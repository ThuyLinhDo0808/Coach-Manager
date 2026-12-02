-- Khu học viên kiểu Tutelo: tin nhắn giữa học viên và coach / trung tâm, đặt lịch (gửi yêu cầu, sale xác nhận),
-- giờ rảnh theo từng coach, số liệu tiến trình (giờ đã học, chuỗi tuần, chứng nhận).
--
-- Tin nhắn: mỗi học viên có một cuộc trò chuyện với mỗi coach (staff_user_id) và một với trung tâm (staff_user_id null:
-- quản lý đào tạo, sale cùng đọc / trả lời). Học viên không có tài khoản thành viên nên mọi thao tác của học viên đi qua
-- hàm security definer theo nz_uid() (tài khoản NexusZone đã gắn hồ sơ học viên). Đội ngũ đọc qua staff_threads().
-- Đặt lịch: request_booking() tạo một nhu cầu trong Tuyển sinh (nguồn "Khu học viên") và gửi kèm một tin nhắn vào cuộc
-- trò chuyện với coach đó; sale gọi xác nhận và xếp lớp như thường (không tự tạo buổi, không trừ gói).

-- ------------------------------------------------------------------ giờ rảnh theo coach
alter table public.free_slots add column if not exists staff_user_id uuid references auth.users (id) on delete set null;
-- học viên tự tắt email nhắc lịch ở trang Cài đặt (set_my_reminder bên dưới)
alter table public.students add column if not exists remind_email boolean not null default true;
comment on column public.free_slots.staff_user_id is 'Coach có giờ rảnh này; trống = coach nào của trung tâm cũng được.';

-- ------------------------------------------------------------------ tin nhắn
create table if not exists public.chat_threads (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  staff_user_id uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  student_read_at timestamptz,
  staff_read_at timestamptz
);
create unique index if not exists chat_threads_pair on public.chat_threads (student_id, coalesce(staff_user_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index if not exists chat_threads_coach on public.chat_threads (coach_id, last_at desc);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.chat_threads (id) on delete cascade,
  coach_id uuid not null references public.coaches (id) on delete cascade,
  from_student boolean not null,
  author_user uuid references auth.users (id) on delete set null,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default clock_timestamp()
);
create index if not exists chat_messages_thread on public.chat_messages (thread_id, created_at);

alter table public.chat_threads enable row level security;
alter table public.chat_messages enable row level security;
revoke all on public.chat_threads, public.chat_messages from anon, authenticated;
-- Đọc / ghi đều qua hàm bên dưới.

-- Người đang đăng nhập có thể trả lời cuộc trò chuyện này với tư cách đội ngũ không.
create or replace function public.chat_staff_can(t public.chat_threads)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    coalesce(t.staff_user_id = (select auth.uid()), false)
    or (t.staff_user_id is null and public.has_any_role(t.coach_id, array['chu', 'quan-ly', 'sale']))
    or public.has_any_role(t.coach_id, array['chu', 'quan-ly'])
  );
$$;

-- Hồ sơ học viên của tài khoản NexusZone đang đăng nhập ở một trung tâm.
create or replace function public.chat_my_student(p_coach uuid)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.id from public.students s
  where s.coach_id = p_coach and public.nz_uid() is not null and s.nz_user_id = public.nz_uid()
  limit 1;
$$;

-- Tên + ảnh hiển thị của một thành viên đội ngũ (hồ sơ công khai nếu có).
create or replace function public.chat_staff_face(p_coach uuid, p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_user is null then
    (select jsonb_build_object('name', c.display_name, 'avatar', c.avatar_url, 'title', 'Trung tâm', 'slug', null) from public.coaches c where c.id = p_coach)
  else coalesce(
    (select jsonb_build_object('name', tp.display_name, 'avatar', tp.avatar_url, 'title', coalesce(tp.title, 'Coach'), 'slug', tp.slug)
       from public.team_profiles tp where tp.coach_id = p_coach and tp.user_id = p_user order by tp.is_public desc limit 1),
    (select jsonb_build_object('name', coalesce(m.display_name, 'Coach'), 'avatar', null, 'title', 'Coach', 'slug', null)
       from public.coach_members m where m.coach_id = p_coach and m.user_id = p_user limit 1),
    jsonb_build_object('name', 'Coach', 'avatar', null, 'title', 'Coach', 'slug', null))
  end;
$$;

-- Học viên mở (hoặc tạo) cuộc trò chuyện với một coach của trung tâm (p_staff null = trung tâm).
create or replace function public.start_thread(p_coach uuid, p_staff uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := public.chat_my_student(p_coach);
  v_id uuid;
begin
  if v_student is null then
    raise exception 'not_student' using errcode = '42501';
  end if;
  if p_staff is not null and not exists (select 1 from public.coach_members m where m.coach_id = p_coach and m.user_id = p_staff) then
    raise exception 'staff_not_found' using errcode = 'P0002';
  end if;
  select id into v_id from public.chat_threads
    where student_id = v_student and staff_user_id is not distinct from p_staff;
  if v_id is null then
    insert into public.chat_threads (coach_id, student_id, staff_user_id) values (p_coach, v_student, p_staff)
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

-- Gửi tin: học viên (chủ cuộc trò chuyện) hoặc đội ngũ được phép.
create or replace function public.send_message(p_thread uuid, p_body text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.chat_threads;
  v_student boolean;
  v_id uuid;
  v_body text := left(trim(coalesce(p_body, '')), 2000);
begin
  select * into t from public.chat_threads where id = p_thread;
  if t.id is null then
    raise exception 'thread_not_found' using errcode = 'P0002';
  end if;
  if v_body = '' then
    raise exception 'empty_message' using errcode = 'P0001';
  end if;
  v_student := public.chat_my_student(t.coach_id) = t.student_id;
  if not coalesce(v_student, false) and not public.chat_staff_can(t) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if (select count(*) from public.chat_messages m where m.thread_id = t.id and m.created_at > now() - interval '1 minute') >= 20 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  insert into public.chat_messages (thread_id, coach_id, from_student, author_user, body)
  values (t.id, t.coach_id, coalesce(v_student, false), case when coalesce(v_student, false) then null else (select auth.uid()) end, v_body)
  returning id into v_id;
  update public.chat_threads set last_at = clock_timestamp(),
    student_read_at = case when coalesce(v_student, false) then clock_timestamp() else student_read_at end,
    staff_read_at = case when coalesce(v_student, false) then staff_read_at else clock_timestamp() end
  where id = t.id;
  return v_id;
end;
$$;

-- Danh sách cuộc trò chuyện của học viên (mọi trung tâm đã gắn), mới nhất trước.
create or replace function public.my_threads()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x ->> 'last_at' desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', t.id, 'coach_id', t.coach_id, 'staff_user_id', t.staff_user_id, 'last_at', t.last_at,
      'staff', public.chat_staff_face(t.coach_id, t.staff_user_id),
      'last', (select jsonb_build_object('body', m.body, 'from_student', m.from_student, 'created_at', m.created_at)
               from public.chat_messages m where m.thread_id = t.id order by m.created_at desc limit 1),
      'unread', (select count(*) from public.chat_messages m where m.thread_id = t.id and not m.from_student
                 and m.created_at > coalesce(t.student_read_at, '-infinity'))
    ) as x
    from public.chat_threads t
    join public.students s on s.id = t.student_id
    where public.nz_uid() is not null and s.nz_user_id = public.nz_uid()
  ) q;
$$;

-- Tin nhắn của một cuộc trò chuyện (học viên chủ hoặc đội ngũ được phép); đánh dấu đã đọc cho bên đang xem.
create or replace function public.thread_messages(p_thread uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  t public.chat_threads;
  v_student boolean;
begin
  select * into t from public.chat_threads where id = p_thread;
  if t.id is null then
    raise exception 'thread_not_found' using errcode = 'P0002';
  end if;
  v_student := coalesce(public.chat_my_student(t.coach_id) = t.student_id, false);
  if not v_student and not public.chat_staff_can(t) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if v_student then
    update public.chat_threads set student_read_at = clock_timestamp() where id = t.id;
  else
    update public.chat_threads set staff_read_at = clock_timestamp() where id = t.id;
  end if;
  return jsonb_build_object(
    'id', t.id, 'coach_id', t.coach_id, 'staff_user_id', t.staff_user_id,
    'staff', public.chat_staff_face(t.coach_id, t.staff_user_id),
    'student', (select jsonb_build_object('id', s.id, 'name', s.full_name) from public.students s where s.id = t.student_id),
    'messages', coalesce((
      select jsonb_agg(jsonb_build_object('id', m.id, 'body', m.body, 'from_student', m.from_student, 'created_at', m.created_at,
        'author', case when m.from_student then null else (public.chat_staff_face(t.coach_id, m.author_user) ->> 'name') end) order by m.created_at)
      from (select * from public.chat_messages where thread_id = t.id order by created_at desc limit 300) m
    ), '[]'::jsonb)
  );
end;
$$;

-- Đội ngũ: cuộc trò chuyện mình được xem (gửi cho mình; gửi trung tâm nếu là quản lý đào tạo / sale).
create or replace function public.staff_threads(p_coach uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x ->> 'last_at' desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', t.id, 'last_at', t.last_at, 'staff_user_id', t.staff_user_id,
      'student', jsonb_build_object('id', s.id, 'name', s.full_name),
      'to', public.chat_staff_face(t.coach_id, t.staff_user_id),
      'last', (select jsonb_build_object('body', m.body, 'from_student', m.from_student, 'created_at', m.created_at)
               from public.chat_messages m where m.thread_id = t.id order by m.created_at desc limit 1),
      'unread', (select count(*) from public.chat_messages m where m.thread_id = t.id and m.from_student
                 and m.created_at > coalesce(t.staff_read_at, '-infinity'))
    ) as x
    from public.chat_threads t
    join public.students s on s.id = t.student_id
    where t.coach_id = p_coach and public.chat_staff_can(t)
  ) q;
$$;

-- ------------------------------------------------------------------ đặt lịch (gửi yêu cầu, sale xác nhận)
-- p_slot: một giờ rảnh (free_slots), hoặc p_class: một lớp đang tuyển; p_date: ngày học viên muốn bắt đầu;
-- p_phone: số điện thoại khi hồ sơ học viên chưa có.
create or replace function public.request_booking(p_coach uuid, p_staff uuid, p_slot uuid, p_class uuid, p_date date, p_note text, p_phone text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student uuid := public.chat_my_student(p_coach);
  st public.students;
  v_slug text;
  v_what text;
  v_course uuid;
  v_lead uuid;
  v_thread uuid;
  v_coach_name text;
  v_note text := left(trim(coalesce(p_note, '')), 500);
  v_days text[] := array['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật'];
begin
  if v_student is null then
    raise exception 'not_student' using errcode = '42501';
  end if;
  select * into st from public.students where id = v_student;
  st.phone := coalesce(st.phone, nullif(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), ''));
  if st.phone is null or st.phone !~ '^0[0-9]{9}$' then
    raise exception 'phone_required' using errcode = 'P0001';
  end if;
  if (select count(*) from public.leads l where l.coach_id = p_coach and l.nz_user_id = public.nz_uid() and l.created_at > now() - interval '1 day') >= 5 then
    raise exception 'rate_limited' using errcode = 'P0001';
  end if;
  select slug into v_slug from public.coaches where id = p_coach;
  if p_slot is not null then
    select v_days[f.weekday] || ' ' || to_char(f.start_time, 'HH24:MI') || '–' || to_char(f.end_time, 'HH24:MI')
           || coalesce(' · ' || v.name, '')
      into v_what
      from public.free_slots f left join public.venues v on v.id = f.venue_id
      where f.id = p_slot and f.coach_id = p_coach and f.is_public;
    if v_what is null then
      raise exception 'slot_not_found' using errcode = 'P0002';
    end if;
  elsif p_class is not null then
    select c.title || coalesce(' · ' || c.schedule_text, ''), c.course_id into v_what, v_course
      from public.classes c where c.id = p_class and c.coach_id = p_coach and c.is_recruiting;
    if v_what is null then
      raise exception 'class_not_found' using errcode = 'P0002';
    end if;
  else
    raise exception 'slot_required' using errcode = 'P0001';
  end if;
  v_coach_name := public.chat_staff_face(p_coach, p_staff) ->> 'name';
  v_what := 'Đặt lịch' || case when p_staff is not null then ' với ' || v_coach_name else '' end || ': ' || v_what
            || case when p_date is not null then ' · bắt đầu ' || to_char(p_date, 'DD/MM/YYYY') else '' end;

  v_lead := public.submit_lead(v_slug, jsonb_build_object(
    'full_name', st.full_name, 'phone', st.phone, 'gender', st.gender, 'birth_year', st.birth_year::text,
    'course_id', v_course, 'source', 'Khu học viên',
    'note', v_what || case when v_note <> '' then E'\n' || v_note else '' end));
  update public.leads set origin = 'nexuszone', nz_user_id = public.nz_uid() where id = v_lead;

  v_thread := public.start_thread(p_coach, p_staff);
  perform public.send_message(v_thread, v_what || case when v_note <> '' then E'\n' || v_note else '' end);
  return v_lead;
end;
$$;

-- ------------------------------------------------------------------ tiến trình của học viên
-- Giờ đã học, số buổi có mặt (mọi lúc), 12 tuần gần nhất, chứng nhận các khoá đã tốt nghiệp.
create or replace function public.my_progress()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'coach_id', s.coach_id,
    'total_sessions', (select count(*) from public.attendance a where a.student_id = s.id and a.status = 'co-mat'),
    'total_minutes', (select coalesce(sum(extract(epoch from cs.ends_at - cs.starts_at) / 60), 0)::int
                        from public.attendance a join public.class_sessions cs on cs.id = a.session_id
                        where a.student_id = s.id and a.status = 'co-mat'),
    'weeks', (select coalesce(jsonb_agg(jsonb_build_object('week', w.week, 'sessions', w.n, 'minutes', w.m) order by w.week), '[]'::jsonb)
                from (select date_trunc('week', cs.starts_at at time zone 'Asia/Ho_Chi_Minh')::date as week, count(*) as n,
                             sum(extract(epoch from cs.ends_at - cs.starts_at) / 60)::int as m
                        from public.attendance a join public.class_sessions cs on cs.id = a.session_id
                        where a.student_id = s.id and a.status = 'co-mat' and cs.starts_at > now() - interval '84 days'
                        group by 1) w),
    'remind_email', s.remind_email,
    'certificates', (select coalesce(jsonb_agg(jsonb_build_object(
                        'enrollment_id', e.id, 'class_title', c.title, 'graduated_at', e.graduated_at, 'final_dupr', e.final_dupr,
                        'final_note', e.final_note, 'sessions_total', e.sessions_total) order by e.graduated_at desc), '[]'::jsonb)
                       from public.enrollments e join public.classes c on c.id = e.class_id
                       where e.student_id = s.id and e.status = 'tot-nghiep')
  )), '[]'::jsonb)
  from public.students s
  where public.nz_uid() is not null and s.nz_user_id = public.nz_uid();
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.start_thread(uuid, uuid)', 'public.send_message(uuid, text)', 'public.my_threads()', 'public.thread_messages(uuid)',
    'public.staff_threads(uuid)', 'public.request_booking(uuid, uuid, uuid, uuid, date, text, text)', 'public.my_progress()'
  ] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  foreach f in array array['public.chat_staff_can(public.chat_threads)', 'public.chat_my_student(uuid)', 'public.chat_staff_face(uuid, uuid)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------- học viên tự tắt / bật email nhắc lịch (trang Cài đặt)

create or replace function public.set_my_reminder(p_coach uuid, p_on boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare v_student uuid := public.chat_my_student(p_coach);
begin
  if v_student is null then raise exception 'not_student'; end if;
  update public.students set remind_email = coalesce(p_on, true) where id = v_student;
  return coalesce(p_on, true);
end;
$$;
revoke all on function public.set_my_reminder(uuid, boolean) from public, anon;
grant execute on function public.set_my_reminder(uuid, boolean) to authenticated;

-- nhắc lịch ngày mai: bỏ qua học viên đã tắt (như 20261204000000_email_notify.sql, thêm điều kiện remind_email)
create or replace function public.send_session_reminders()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tomorrow date := ((now() at time zone 'Asia/Ho_Chi_Minh') + interval '1 day')::date;
  r record;
  v_count int := 0;
begin
  for r in
    select st.coach_id, st.id as student_id, st.full_name, u.email,
      string_agg(
        '<li><b>' || to_char(cs.starts_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI') || '</b> · ' || public.nz_html(coalesce(cl.title, cs.title, 'Buổi học'))
          || coalesce(' · ' || public.nz_html(v.name), '') || coalesce(' — ' || public.nz_html(v.address), '') || '</li>',
        '' order by cs.starts_at) as items
    from public.students st
    join auth.users u on (u.raw_app_meta_data ->> 'nz_user_id') = st.nz_user_id::text
    join public.class_sessions cs on cs.coach_id = st.coach_id
    left join public.classes cl on cl.id = cs.class_id
    left join public.venues v on v.id = coalesce(cs.venue_id, cl.venue_id)
    where st.nz_user_id is not null and st.status = 'dang-hoc' and st.remind_email
      and cs.status <> 'huy' and cs.kind <> 'hoc-thu'
      and (cs.starts_at at time zone 'Asia/Ho_Chi_Minh')::date = v_tomorrow
      and (
        exists (select 1 from public.enrollments e where e.student_id = st.id and e.class_id = cs.class_id and e.status = 'dang-hoc')
        or exists (select 1 from public.makeups mk where mk.session_id = cs.id and mk.student_id = st.id)
      )
      and not exists (select 1 from public.attendance a where a.session_id = cs.id and a.student_id = st.id)
      and public.notify_email_on(st.coach_id, 'session_reminder')
    group by st.coach_id, st.id, st.full_name, u.email
  loop
    perform public.send_email(r.coach_id, 'session_reminder', r.student_id::text || ':' || v_tomorrow, r.email,
      'Nhắc lịch học ngày mai ' || to_char(v_tomorrow, 'DD/MM'),
      '<p>Chào ' || public.nz_html(r.full_name) || ', ngày mai bạn có lịch học:</p><ul>' || r.items || '</ul>'
        || '<p>Không đi được? <a href="' || public.notify_site() || '/hoc-vien">Báo nghỉ ở khu học viên</a>.</p>');
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.send_session_reminders() from public, anon, authenticated;
