-- Kết nối với NexusZone Play (repo pickleball-manager) qua API.
-- Máy chủ NexusZone đã đọc database này bằng khoá máy chủ (biến môi trường trên Render, xem
-- backend/src/services/coachWeb.js bên đó). Mọi việc ghi / đọc chi tiết cho phần kết nối đi qua
-- các hàm dưới đây, chỉ khoá máy chủ (service_role) gọi được — web này vẫn chỉ dùng khoá công khai.
--
-- Luồng:
--   1. Gắn tài khoản: Team Leader / quản lý tạo mã liên kết cho học viên → học viên nhập mã ở Play
--      → NexusZone gọi nz_redeem_link → students.nz_user_id = tài khoản NexusZone.
--   2. Lịch học sang Play: NexusZone gọi nz_player_overview khi người chơi mở trang lớp học.
--   3. DUPR về Academy: NexusZone gọi nz_set_dupr khi người chơi liên kết hoặc đổi DUPR.
--   4. Nhu cầu từ Play: NexusZone gọi nz_submit_lead (người chơi đã đồng ý chia sẻ thông tin).
-- Cần chạy sau 20261124000000_split_engine.sql (dùng deducted_statuses). Chạy lại nhiều lần cũng không sao.

-- ================================================================ cột mới
alter table public.students add column if not exists nz_user_id uuid;
alter table public.students add column if not exists nz_linked_at timestamptz;
alter table public.students add column if not exists nz_dupr numeric(4, 2);
alter table public.students add column if not exists nz_dupr_at timestamptz;
create unique index if not exists students_nz_user on public.students (coach_id, nz_user_id) where nz_user_id is not null;

alter table public.leads add column if not exists nz_user_id uuid;
alter table public.leads drop constraint if exists leads_origin_check;
alter table public.leads add constraint leads_origin_check
  check (origin in ('form', 'facebook', 'zalo', 'tiktok', 'gioi-thieu', 'truc-tiep', 'khac', 'nexuszone'));

-- Mã liên kết: chỉ lưu mã băm, hết hạn sau 14 ngày, dùng một lần.
create table if not exists public.nz_link_codes (
  code_hash text primary key,
  coach_id uuid not null references public.coaches (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  expires_at timestamptz not null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  used_at timestamptz
);
alter table public.nz_link_codes enable row level security;
-- Không có policy: chỉ đọc / ghi qua các hàm security definer.
revoke all on public.nz_link_codes from anon, authenticated;

create or replace function public.nz_code_hash(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  -- "nza-1a2b 3c4d" → "1A2B3C4D" rồi băm.
  select encode(sha256(convert_to(regexp_replace(upper(regexp_replace(coalesce(p_code, ''), '^\s*NZA', '', 'i')), '[^0-9A-F]', '', 'g'), 'UTF8')), 'hex');
$$;

-- ================================================================ phía Academy (người đăng nhập)
-- Tạo mã liên kết cho một học viên. Team Leader / quản lý đào tạo. Trả mã dạng NZA-XXXX-XXXX.
create or replace function public.create_nz_link_code(p_student uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach uuid;
  v_raw text;
begin
  select coach_id into v_coach from public.students where id = p_student;
  if v_coach is null or not public.has_any_role(v_coach, array['chu', 'quan-ly']) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  delete from public.nz_link_codes where student_id = p_student and used_at is null;
  v_raw := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  insert into public.nz_link_codes (code_hash, coach_id, student_id, expires_at, created_by)
  values (public.nz_code_hash(v_raw), v_coach, p_student, now() + interval '14 days', (select auth.uid()));
  return 'NZA-' || substr(v_raw, 1, 4) || '-' || substr(v_raw, 5, 4);
end;
$$;
revoke all on function public.create_nz_link_code(uuid) from public, anon;
grant execute on function public.create_nz_link_code(uuid) to authenticated;

-- Huỷ liên kết từ phía Academy: Team Leader / quản lý (cập nhật thẳng bảng students theo RLS hiện có)
-- hoặc qua hàm này.
create or replace function public.clear_nz_link(p_student uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_coach uuid;
begin
  select coach_id into v_coach from public.students where id = p_student;
  if v_coach is null or not public.has_any_role(v_coach, array['chu', 'quan-ly']) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.students set nz_user_id = null, nz_linked_at = null where id = p_student;
  delete from public.nz_link_codes where student_id = p_student and used_at is null;
end;
$$;
revoke all on function public.clear_nz_link(uuid) from public, anon;
grant execute on function public.clear_nz_link(uuid) to authenticated;

-- ================================================================ phía NexusZone (chỉ service_role)
-- Các trung tâm đang nhận học viên (để Play hiện nút "Học với …").
create or replace function public.nz_centers()
returns table (slug text, display_name text, tagline text, avatar_url text, area text)
language sql
stable
security definer
set search_path = ''
as $$
  select c.slug, c.display_name, c.tagline, c.avatar_url, c.area from public.coaches c where c.accepting_students order by c.created_at;
$$;

-- Đổi mã liên kết lấy học viên. Lỗi: code_invalid (sai / hết hạn / đã dùng), already_linked (tài khoản đã gắn học viên khác ở trung tâm này).
create or replace function public.nz_redeem_link(p_code text, p_user uuid, p_dupr numeric)
returns table (coach_id uuid, center_name text, student_name text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.nz_link_codes;
begin
  if p_user is null then
    raise exception 'user_required';
  end if;
  select * into c from public.nz_link_codes
    where code_hash = public.nz_code_hash(p_code) and used_at is null and expires_at > now()
    for update;
  if c.code_hash is null then
    raise exception 'code_invalid' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.students s where s.coach_id = c.coach_id and s.nz_user_id = p_user and s.id <> c.student_id) then
    raise exception 'already_linked' using errcode = 'P0001';
  end if;
  update public.students s
    set nz_user_id = p_user, nz_linked_at = now(),
        nz_dupr = coalesce(p_dupr, s.nz_dupr), nz_dupr_at = case when p_dupr is not null then now() else s.nz_dupr_at end,
        dupr_current = coalesce(p_dupr, s.dupr_current), dupr_start = coalesce(s.dupr_start, p_dupr)
    where s.id = c.student_id;
  update public.nz_link_codes set used_at = now() where code_hash = c.code_hash;
  return query
    select c.coach_id, co.display_name, s.full_name
    from public.students s join public.coaches co on co.id = s.coach_id
    where s.id = c.student_id;
end;
$$;

-- Tổng quan cho người chơi: mỗi trung tâm đã liên kết, các gói (còn mấy buổi) và buổi học 45 ngày tới.
-- Không có học phí, SĐT, ghi chú.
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
        'used', (select count(*) from public.attendance a join public.class_sessions cs on cs.id = a.session_id
                 where a.student_id = s.id and cs.class_id = e.class_id and a.status = any (public.deducted_statuses(s.coach_id))),
        'status', e.status
      ) order by e.created_at), '[]'::jsonb)
      from public.enrollments e join public.classes cl on cl.id = e.class_id
      where e.student_id = s.id and e.status <> 'nghi'
    ),
    'sessions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'starts_at', cs.starts_at,
        'ends_at', cs.ends_at,
        'class_title', cl.title,
        'seq', cs.seq,
        'status', cs.status,
        'venue_name', v.name,
        'venue_address', v.address,
        'maps_url', v.maps_url,
        'teacher_name', m.display_name
      ) order by cs.starts_at), '[]'::jsonb)
      from public.enrollments e
      join public.class_sessions cs on cs.class_id = e.class_id
      join public.classes cl on cl.id = cs.class_id
      left join public.venues v on v.id = coalesce(cs.venue_id, cl.venue_id)
      left join public.coach_members m on m.coach_id = cs.coach_id and m.user_id = cs.teacher_id
      where e.student_id = s.id and e.status = 'dang-hoc'
        and cs.starts_at >= now() - interval '1 day' and cs.starts_at < now() + interval '45 days'
    )
  ) order by co.display_name), '[]'::jsonb)
  from public.students s join public.coaches co on co.id = s.coach_id
  where s.nz_user_id = p_user;
$$;

-- DUPR mới nhất từ NexusZone cho mọi học viên gắn tài khoản này. Trả số học viên được cập nhật.
create or replace function public.nz_set_dupr(p_user uuid, p_dupr numeric)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  if p_dupr is null or p_dupr < 1 or p_dupr > 8 then
    return 0;
  end if;
  update public.students s
    set nz_dupr = p_dupr, nz_dupr_at = now(), dupr_current = p_dupr, dupr_start = coalesce(s.dupr_start, p_dupr)
    where s.nz_user_id = p_user;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Người chơi huỷ liên kết từ Play (một trung tâm, hoặc tất cả khi p_coach null).
create or replace function public.nz_unlink(p_user uuid, p_coach uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  n int;
begin
  update public.students set nz_user_id = null, nz_linked_at = null
    where nz_user_id = p_user and (p_coach is null or coach_id = p_coach);
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Nhu cầu học từ Play: dùng đúng submit_lead (giới hạn số lần, gợi ý lớp) rồi đánh dấu nguồn NexusZone.
create or replace function public.nz_submit_lead(p_coach_slug text, p jsonb, p_user uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  v_id := public.submit_lead(p_coach_slug, p || jsonb_build_object('source', coalesce(nullif(p ->> 'source', ''), 'NexusZone Play')));
  update public.leads set origin = 'nexuszone', nz_user_id = p_user where id = v_id;
  return v_id;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.nz_centers()', 'public.nz_redeem_link(text, uuid, numeric)', 'public.nz_player_overview(uuid)',
    'public.nz_set_dupr(uuid, numeric)', 'public.nz_unlink(uuid, uuid)', 'public.nz_submit_lead(text, jsonb, uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
end $$;
