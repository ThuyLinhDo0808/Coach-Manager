-- Học bù và dời buổi do mưa.
--
-- Học bù: học viên nghỉ (báo nghỉ, không mất buổi) được xếp
--   (a) ghép vào một buổi có sẵn của lớp khác (hoặc buổi khác của chính lớp), hoặc
--   (b) một buổi bù riêng (class_sessions.kind = 'bu', không gắn lớp: 1-1 / nhóm nhỏ).
-- Mỗi lượt bù là một dòng makeups (đăng ký gốc × buổi). Điểm danh ở buổi đó tự gắn về đăng ký gốc
-- (attendance.enrollment_id) nên trừ vào gói gốc và chia tiền theo đăng ký gốc, coach dạy buổi bù nhận phần dạy.
-- Giới hạn theo Quy định lớp học: makeup_max (số buổi bù tối đa / khoá, 0 = không học bù) và
-- makeup_days (hạn: trong bao nhiêu ngày sau buổi cuối của lớp).
--
-- Dời buổi do mưa / sân đóng: huỷ buổi (ghi lý do) và thêm một buổi thay cùng giờ tuần sau; nếu lớp đã có
-- buổi hôm đó thì thêm sau buổi cuối của lớp một tuần.

-- ---------------------------------------------------------------- cột mới
alter table public.class_sessions drop constraint if exists class_sessions_kind_check;
alter table public.class_sessions add constraint class_sessions_kind_check check (kind in ('day', 'hoc-thu', 'bu'));
alter table public.class_sessions drop constraint if exists class_sessions_class_needed;
alter table public.class_sessions add constraint class_sessions_class_needed check (class_id is not null or kind in ('hoc-thu', 'bu'));
alter table public.class_sessions add column if not exists cancel_reason text check (char_length(cancel_reason) <= 200);
alter table public.class_sessions add column if not exists replaces_session_id uuid references public.class_sessions (id) on delete set null;

alter table public.attendance add column if not exists enrollment_id uuid references public.enrollments (id) on delete set null;

create table if not exists public.makeups (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  session_id uuid not null references public.class_sessions (id) on delete cascade,
  missed_session_id uuid references public.class_sessions (id) on delete set null,
  note text check (char_length(note) <= 200),
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (session_id, student_id)
);
create index if not exists makeups_enrollment on public.makeups (enrollment_id);
alter table public.makeups enable row level security;
drop policy if exists "Đọc học bù" on public.makeups;
create policy "Đọc học bù" on public.makeups for select to authenticated
  using (public.has_any_role(coach_id, array['chu', 'quan-ly']) or public.works_in_session(session_id));
-- Ghi qua hàm add_makeup / create_makeup_session / remove_makeup.
revoke insert, update, delete on public.makeups from anon, authenticated;
grant select on public.makeups to authenticated;

-- Tìm ràng buộc "class_id is not null or kind = 'hoc-thu'" cũ (tên do Postgres tự đặt) và bỏ.
do $$
declare c record;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'public.class_sessions'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%class_id IS NOT NULL%' and conname <> 'class_sessions_class_needed'
  loop
    execute format('alter table public.class_sessions drop constraint %I', c.conname);
  end loop;
end $$;

-- ---------------------------------------------------------------- số buổi đã dùng của một đăng ký
-- Buổi của lớp gốc + buổi học bù gắn đăng ký này; trừ theo Quy định lớp học.
create or replace function public.enrollment_used(p_enrollment uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::int
  from public.enrollments e
  join public.attendance a on a.student_id = e.student_id
  join public.class_sessions cs on cs.id = a.session_id
  where e.id = p_enrollment
    and (a.enrollment_id = e.id or (a.enrollment_id is null and cs.class_id = e.class_id))
    and a.status = any (public.deducted_statuses(e.coach_id));
$$;
revoke all on function public.enrollment_used(uuid) from public, anon, authenticated;

-- Điểm danh học viên học bù: tự gắn đăng ký gốc.
create or replace function public.attendance_makeup_link()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.enrollment_id is null then
    select mk.enrollment_id into new.enrollment_id
      from public.makeups mk where mk.session_id = new.session_id and mk.student_id = new.student_id;
  end if;
  return new;
end;
$$;
drop trigger if exists attendance_makeup_link on public.attendance;
create trigger attendance_makeup_link before insert or update on public.attendance
  for each row execute function public.attendance_makeup_link();

-- ---------------------------------------------------------------- xếp học bù
-- Lỗi: not_allowed, enrollment_not_found, session_not_found, no_makeup (trung tâm không cho học bù),
-- makeup_limit (hết số buổi bù), too_late (quá hạn học bù), already_in (học viên đã có trong buổi đó).
create or replace function public.add_makeup(p_enrollment uuid, p_session uuid, p_missed uuid default null, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.enrollments;
  s public.class_sessions;
  v_max int;
  v_days int;
  v_end timestamptz;
  v_id uuid;
begin
  select * into e from public.enrollments where id = p_enrollment;
  if e.id is null then
    raise exception 'enrollment_not_found' using errcode = 'P0001';
  end if;
  if not public.has_any_role(e.coach_id, array['chu', 'quan-ly']) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into s from public.class_sessions where id = p_session and coach_id = e.coach_id;
  if s.id is null or s.status = 'huy' or s.kind = 'hoc-thu' or s.starts_at < now() - interval '1 day' then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;
  if s.class_id = e.class_id and s.kind = 'day' then
    -- Buổi của chính lớp mình: học viên đã có sẵn trong buổi.
    raise exception 'already_in' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.enrollments x where x.class_id = s.class_id and x.student_id = e.student_id and x.status = 'dang-hoc')
     or exists (select 1 from public.makeups mk where mk.session_id = p_session and mk.student_id = e.student_id) then
    raise exception 'already_in' using errcode = 'P0001';
  end if;

  select coalesce((c.settings -> 'rules' ->> 'makeup_max')::int, 2), coalesce((c.settings -> 'rules' ->> 'makeup_days')::int, 30)
    into v_max, v_days from public.coaches c where c.id = e.coach_id;
  if v_max <= 0 then
    raise exception 'no_makeup' using errcode = 'P0001';
  end if;
  if (select count(*) from public.makeups mk where mk.enrollment_id = e.id) >= v_max then
    raise exception 'makeup_limit' using errcode = 'P0001', detail = v_max::text;
  end if;
  select max(cs.ends_at) into v_end from public.class_sessions cs where cs.class_id = e.class_id and cs.status <> 'huy' and cs.kind = 'day';
  if v_end is not null and s.starts_at > v_end + make_interval(days => v_days) then
    raise exception 'too_late' using errcode = 'P0001', detail = v_days::text;
  end if;

  insert into public.makeups (coach_id, enrollment_id, student_id, session_id, missed_session_id, note, created_by)
  values (e.coach_id, e.id, e.student_id, p_session, p_missed, nullif(left(trim(p_note), 200), ''), (select auth.uid()))
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function public.add_makeup(uuid, uuid, uuid, text) from public, anon;
grant execute on function public.add_makeup(uuid, uuid, uuid, text) to authenticated;

-- Tạo buổi bù riêng rồi xếp học viên vào.
create or replace function public.create_makeup_session(
  p_enrollment uuid, p_starts timestamptz, p_minutes int, p_teacher uuid default null, p_venue uuid default null,
  p_missed uuid default null, p_note text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.enrollments;
  v_title text;
  v_session uuid;
begin
  select * into e from public.enrollments where id = p_enrollment;
  if e.id is null then
    raise exception 'enrollment_not_found' using errcode = 'P0001';
  end if;
  if not public.has_any_role(e.coach_id, array['chu', 'quan-ly']) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_minutes is null or p_minutes < 15 or p_minutes > 240 or p_starts < now() - interval '1 day' then
    raise exception 'bad_time' using errcode = 'P0001';
  end if;
  select 'Học bù · ' || c.title into v_title from public.classes c where c.id = e.class_id;
  insert into public.class_sessions (coach_id, class_id, kind, title, starts_at, ends_at, venue_id, teacher_id, status)
  values (e.coach_id, null, 'bu', left(coalesce(v_title, 'Học bù'), 200), p_starts, p_starts + make_interval(mins => p_minutes),
    coalesce(p_venue, (select c.venue_id from public.classes c where c.id = e.class_id)),
    coalesce(p_teacher, (select c.main_coach_id from public.classes c where c.id = e.class_id)), 'du-kien')
  returning id into v_session;
  perform public.add_makeup(p_enrollment, v_session, p_missed, p_note);
  return v_session;
end;
$$;
revoke all on function public.create_makeup_session(uuid, timestamptz, int, uuid, uuid, uuid, text) from public, anon;
grant execute on function public.create_makeup_session(uuid, timestamptz, int, uuid, uuid, uuid, text) to authenticated;

-- Bỏ một lượt học bù (khi chưa điểm danh). Buổi bù riêng không còn ai thì xoá luôn buổi.
create or replace function public.remove_makeup(p_makeup uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  mk public.makeups;
  v_kind text;
begin
  select * into mk from public.makeups where id = p_makeup;
  if mk.id is null then
    return;
  end if;
  if not public.has_any_role(mk.coach_id, array['chu', 'quan-ly']) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if exists (select 1 from public.attendance a where a.session_id = mk.session_id and a.student_id = mk.student_id and a.status <> 'bao-nghi') then
    raise exception 'already_marked' using errcode = 'P0001';
  end if;
  delete from public.attendance a where a.session_id = mk.session_id and a.student_id = mk.student_id;
  delete from public.makeups where id = p_makeup;
  select kind into v_kind from public.class_sessions where id = mk.session_id;
  if v_kind = 'bu' and not exists (select 1 from public.makeups x where x.session_id = mk.session_id) then
    delete from public.class_sessions where id = mk.session_id;
  end if;
end;
$$;
revoke all on function public.remove_makeup(uuid) from public, anon;
grant execute on function public.remove_makeup(uuid) to authenticated;

-- ---------------------------------------------------------------- dời buổi do mưa / sân đóng
-- Huỷ buổi (ghi lý do) và thêm buổi thay: cùng giờ tuần sau; lớp đã có buổi hôm đó thì sau buổi cuối của lớp 1 tuần.
-- Trả id buổi mới. Lỗi: not_allowed, session_not_found.
create or replace function public.rain_reschedule(p_session uuid, p_reason text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.class_sessions;
  v_start timestamptz;
  v_last public.class_sessions;
  v_seq int;
  v_new uuid;
begin
  select * into s from public.class_sessions where id = p_session;
  if s.id is null or s.status = 'huy' or s.kind <> 'day' or s.class_id is null then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;
  if not public.has_any_role(s.coach_id, array['chu', 'quan-ly']) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  v_start := s.starts_at + interval '7 days';
  if exists (
    select 1 from public.class_sessions x
    where x.class_id = s.class_id and x.status <> 'huy' and x.id <> s.id
      and (x.starts_at at time zone 'Asia/Ho_Chi_Minh')::date = (v_start at time zone 'Asia/Ho_Chi_Minh')::date
  ) then
    select * into v_last from public.class_sessions x
      where x.class_id = s.class_id and x.status <> 'huy' and x.id <> s.id order by x.starts_at desc limit 1;
    v_start := greatest(v_last.starts_at, s.starts_at) + interval '7 days';
  end if;
  select coalesce(max(x.seq), 0) + 1 into v_seq from public.class_sessions x where x.class_id = s.class_id;

  update public.class_sessions
    set status = 'huy', cancel_reason = coalesce(nullif(left(trim(p_reason), 200), ''), 'Mưa / sân đóng')
    where id = s.id;
  insert into public.class_sessions (coach_id, class_id, kind, seq, title, starts_at, ends_at, venue_id, topic, plan, teacher_id, assistant_id, status, replaces_session_id)
  values (s.coach_id, s.class_id, 'day', v_seq, s.title, v_start, v_start + (s.ends_at - s.starts_at), s.venue_id, s.topic, s.plan, s.teacher_id, s.assistant_id, 'du-kien', s.id)
  returning id into v_new;
  -- Học viên đã báo nghỉ buổi huỷ thì gỡ (buổi không diễn ra).
  delete from public.attendance a where a.session_id = s.id and a.status = 'bao-nghi';
  return v_new;
end;
$$;
revoke all on function public.rain_reschedule(uuid, text) from public, anon;
grant execute on function public.rain_reschedule(uuid, text) to authenticated;

-- ---------------------------------------------------------------- các hàm cũ tính theo học bù
create or replace function public.regen_session_split(p_session uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.class_sessions;
  v_day date;
  v_month text;
  v_rule public.split_rules;
  v_teacher_name text;
  v_count int := 0;
  r record;
  v_base int;
  v_parts jsonb;
  v_sum int;
  sh jsonb;
  v_amt int;
begin
  select * into s from public.class_sessions where id = p_session;
  if s.id is null then
    return 0;
  end if;
  v_day := (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date;
  v_month := to_char(v_day, 'YYYY-MM');
  if public.month_closed(s.coach_id, v_month) then
    return 0;
  end if;
  delete from public.split_entries where session_id = p_session;
  if s.status = 'huy' or s.kind = 'hoc-thu' then
    return 0;
  end if;

  select * into v_rule from public.split_rules
    where coach_id = s.coach_id and effective_from <= v_day
    order by effective_from desc limit 1;
  if v_rule.id is null then
    return 0;
  end if;
  select display_name into v_teacher_name from public.coach_members where coach_id = s.coach_id and user_id = s.teacher_id;

  for r in
    select a.student_id, e.id as enrollment_id, e.closer_id, e.price, e.sessions_total, e.price_per_session,
      (select display_name from public.coach_members m where m.coach_id = s.coach_id and m.user_id = e.closer_id) as closer_name
    from public.attendance a
    -- Học viên của lớp, hoặc học viên học bù (điểm danh gắn đăng ký gốc qua makeups).
    join public.enrollments e on e.student_id = a.student_id
      and (e.id = a.enrollment_id or (a.enrollment_id is null and e.class_id = s.class_id))
    where a.session_id = p_session and a.status = any (public.deducted_statuses(s.coach_id))
  loop
    v_base := coalesce(nullif(r.price_per_session, 0), case when r.sessions_total > 0 then r.price / r.sessions_total end);
    if v_base is null or v_base <= 0 then
      continue;
    end if;
    v_sum := 0;
    -- sale, coach, dự phòng, phát triển, cổ đông: làm tròn xuống; vận hành nhận phần còn lại.
    insert into public.split_entries (coach_id, session_id, student_id, enrollment_id, entry_date, month, rule_id, base_amount, party_kind, party_user_id, party_name, amount)
    values
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'sale', r.closer_id, coalesce(r.closer_name, case when r.closer_id is null then 'Chưa có người chốt' end), v_base::bigint * v_rule.sale_bp / 10000),
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'coach', s.teacher_id, coalesce(v_teacher_name, case when s.teacher_id is null then 'Chưa có người dạy' end), v_base::bigint * v_rule.coach_bp / 10000),
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'quy-du-phong', null, null, v_base::bigint * v_rule.reserve_bp / 10000),
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'quy-phat-trien', null, null, v_base::bigint * v_rule.dev_bp / 10000);
    v_sum := v_base::bigint * v_rule.sale_bp / 10000 + v_base::bigint * v_rule.coach_bp / 10000 + v_base::bigint * v_rule.reserve_bp / 10000 + v_base::bigint * v_rule.dev_bp / 10000;
    for sh in select * from jsonb_array_elements(v_rule.shareholders)
    loop
      v_amt := v_base::bigint * (sh ->> 'bp')::int / 10000;
      v_sum := v_sum + v_amt;
      insert into public.split_entries (coach_id, session_id, student_id, enrollment_id, entry_date, month, rule_id, base_amount, party_kind, party_user_id, party_name, amount)
      values (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'co-dong', nullif(sh ->> 'user_id', '')::uuid, sh ->> 'name', v_amt);
    end loop;
    insert into public.split_entries (coach_id, session_id, student_id, enrollment_id, entry_date, month, rule_id, base_amount, party_kind, party_user_id, party_name, amount)
    values (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'quy-van-hanh', null, null, v_base - v_sum);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

drop function if exists public.session_roster(uuid);
create or replace function public.session_roster(p_session uuid)
returns table (student_id uuid, full_name text, sessions_total int, used int, attendance text, makeup boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v public.class_sessions;
begin
  select * into v from public.class_sessions where id = p_session;
  if v.id is null then
    return;
  end if;
  if not (public.has_any_role(v.coach_id, array['chu', 'quan-ly']) or public.works_in_session(p_session)) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select st.id, st.full_name, e.sessions_total, public.enrollment_used(e.id),
      (select a.status from public.attendance a where a.session_id = p_session and a.student_id = st.id),
      exists (select 1 from public.makeups mk where mk.session_id = p_session and mk.enrollment_id = e.id)
    from public.enrollments e join public.students st on st.id = e.student_id
    where (v.class_id is not null and e.class_id = v.class_id
        and (e.status = 'dang-hoc' or exists (select 1 from public.attendance a where a.session_id = p_session and a.student_id = st.id)))
      or exists (select 1 from public.makeups mk where mk.session_id = p_session and mk.enrollment_id = e.id)
    order by st.full_name;
end;
$$;
revoke all on function public.session_roster(uuid) from public, anon;
grant execute on function public.session_roster(uuid) to authenticated;

create or replace function public.nz_player_overview(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'coach_id', s.coach_id,
    'center_name', co.display_name,
    'center_slug', co.slug,
    'student_name', s.full_name,
    'linked_at', s.nz_linked_at,
    'packages', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'class_title', cl.title,
        'sessions_total', e.sessions_total,
        'used', public.enrollment_used(e.id),
        'status', e.status
      ) order by e.created_at), '[]'::jsonb)
      from public.enrollments e join public.classes cl on cl.id = e.class_id
      where e.student_id = s.id and e.status <> 'nghi'
    ),
    'sessions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'starts_at', cs.starts_at,
        'ends_at', cs.ends_at,
        'class_title', coalesce(cl.title, cs.title),
        'seq', cs.seq,
        'status', cs.status,
        'venue_name', v.name,
        'venue_address', v.address,
        'maps_url', v.maps_url,
        'teacher_name', m.display_name
      ) order by cs.starts_at), '[]'::jsonb)
      from public.class_sessions cs
      left join public.classes cl on cl.id = cs.class_id
      left join public.venues v on v.id = coalesce(cs.venue_id, cl.venue_id)
      left join public.coach_members m on m.coach_id = cs.coach_id and m.user_id = cs.teacher_id
      where cs.coach_id = s.coach_id
        and cs.starts_at >= now() - interval '1 day' and cs.starts_at < now() + interval '45 days'
        and (exists (select 1 from public.enrollments e where e.student_id = s.id and e.class_id = cs.class_id and e.status = 'dang-hoc')
          or exists (select 1 from public.makeups mk where mk.session_id = cs.id and mk.student_id = s.id))
    )
  ) order by co.display_name), '[]'::jsonb)
  from public.students s join public.coaches co on co.id = s.coach_id
  where s.nz_user_id = p_user;
$$;

create or replace function public.my_portal()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'coach_id', s.coach_id,
    'center_name', co.display_name,
    'center_slug', co.slug,
    'center_avatar', co.avatar_url,
    'notice_hours', coalesce((co.settings -> 'rules' ->> 'notice_hours')::int, 12),
    'student', jsonb_build_object(
      'id', s.id, 'full_name', s.full_name, 'status', s.status,
      'dupr_start', s.dupr_start, 'dupr_current', s.dupr_current, 'linked_at', s.nz_linked_at
    ),
    'packages', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'enrollment_id', e.id,
        'class_title', cl.title,
        'sessions_total', e.sessions_total,
        'used', public.enrollment_used(e.id),
        'status', e.status,
        'final_dupr', e.final_dupr
      ) order by e.created_at desc), '[]'::jsonb)
      from public.enrollments e join public.classes cl on cl.id = e.class_id
      where e.student_id = s.id
    ),
    'sessions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', cs.id,
        'starts_at', cs.starts_at,
        'ends_at', cs.ends_at,
        'class_title', coalesce(cl.title, cs.title),
        'kind', cs.kind,
        'seq', cs.seq,
        'status', cs.status,
        'venue_name', v.name,
        'venue_address', v.address,
        'maps_url', v.maps_url,
        'teacher_name', m.display_name,
        'attendance', a.status,
        'by_student', coalesce(a.by_student, false),
        'note', case when a.by_student then a.note end,
        'makeup', exists (select 1 from public.makeups mk where mk.session_id = cs.id and mk.student_id = s.id)
      ) order by cs.starts_at), '[]'::jsonb)
      from public.class_sessions cs
      left join public.classes cl on cl.id = cs.class_id
      left join public.venues v on v.id = coalesce(cs.venue_id, cl.venue_id)
      left join public.coach_members m on m.coach_id = cs.coach_id and m.user_id = cs.teacher_id
      left join public.attendance a on a.session_id = cs.id and a.student_id = s.id
      where cs.coach_id = s.coach_id
        and cs.starts_at >= now() - interval '60 days' and cs.starts_at < now() + interval '60 days'
        and (
          exists (select 1 from public.enrollments e where e.student_id = s.id and e.class_id = cs.class_id and e.status <> 'nghi')
          or a.student_id is not null
          or exists (select 1 from public.makeups mk where mk.session_id = cs.id and mk.student_id = s.id)
          or (cs.kind = 'hoc-thu' and cs.lead_id is not null and cs.lead_id = s.lead_id)
        )
    ),
    'feedback', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'session_id', f.session_id,
        'starts_at', cs.starts_at,
        'class_title', coalesce(cl.title, cs.title),
        'seq', cs.seq,
        'teacher_name', m.display_name,
        'scores', f.scores,
        'comment', f.comment,
        'video_url', f.video_url,
        'homework', case when hv.id is not null then jsonb_build_object('title', hv.title, 'youtube_id', hv.youtube_id) end
      ) order by cs.starts_at desc), '[]'::jsonb)
      from public.session_feedback f
      join public.class_sessions cs on cs.id = f.session_id
      left join public.classes cl on cl.id = cs.class_id
      left join public.coach_members m on m.coach_id = f.coach_id and m.user_id = coalesce(f.author_id, cs.teacher_id)
      left join public.videos hv on hv.id = f.homework_video_id
      where f.student_id = s.id and f.shared
    ),
    'videos', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', vd.id, 'title', vd.title, 'youtube_id', vd.youtube_id, 'description', vd.description,
        'level', vd.level, 'duration_text', vd.duration_text
      ) order by vd.sort, vd.created_at desc), '[]'::jsonb)
      from public.videos vd
      where vd.coach_id = s.coach_id and vd.visibility = 'students' and vd.youtube_id is not null
    )
  ) order by co.display_name), '[]'::jsonb)
  from public.students s join public.coaches co on co.id = s.coach_id
  where public.nz_uid() is not null and s.nz_user_id = public.nz_uid();
$$;

create or replace function public.report_absence(p_session uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.class_sessions;
  v_student uuid;
  v_hours int;
  v_existing text;
begin
  if public.nz_uid() is null then
    raise exception 'not_linked' using errcode = 'P0001';
  end if;
  select * into v_session from public.class_sessions where id = p_session;
  if v_session.id is null or v_session.status = 'huy' then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;
  select s.id into v_student from public.students s
    where s.coach_id = v_session.coach_id and s.nz_user_id = public.nz_uid()
      and (
        exists (select 1 from public.enrollments e where e.student_id = s.id and e.class_id = v_session.class_id and e.status = 'dang-hoc')
        or (v_session.kind = 'hoc-thu' and v_session.lead_id is not null and v_session.lead_id = s.lead_id)
        or exists (select 1 from public.makeups mk where mk.session_id = p_session and mk.student_id = s.id)
      )
    limit 1;
  if v_student is null then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;
  v_hours := coalesce((select (c.settings -> 'rules' ->> 'notice_hours')::int from public.coaches c where c.id = v_session.coach_id), 12);
  if now() > v_session.starts_at - make_interval(hours => v_hours) then
    raise exception 'too_late' using errcode = 'P0001', detail = v_hours::text;
  end if;
  select a.status into v_existing from public.attendance a where a.session_id = p_session and a.student_id = v_student;
  if v_existing is not null and v_existing <> 'bao-nghi' then
    raise exception 'already_marked' using errcode = 'P0001';
  end if;
  insert into public.attendance (session_id, student_id, coach_id, status, marked_by, marked_at, note, by_student)
  values (p_session, v_student, v_session.coach_id, 'bao-nghi', (select auth.uid()), now(), nullif(left(trim(p_note), 300), ''), true)
  on conflict (session_id, student_id) do update
    set status = 'bao-nghi', marked_by = excluded.marked_by, marked_at = now(), note = excluded.note, by_student = true;
end;
$$;
