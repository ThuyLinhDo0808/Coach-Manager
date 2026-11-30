-- Một cửa đăng nhập: mọi người (học viên, coach, đội ngũ) đăng nhập bằng tài khoản NexusZone ngay trên trang
-- /dang-nhap. Đội ngũ không tự đăng ký: Team Leader tạo tài khoản NexusZone cho thành viên mới (hoặc thêm tài khoản
-- NexusZone có sẵn) ở Cài đặt › Thành viên & quyền; máy chủ NexusZone tạo tài khoản rồi gọi các hàm nz_staff_* dưới
-- đây (chỉ khoá máy chủ gọi được). Lời mời nối theo mã người chơi NexusZone (nz_user_id), không theo email.
-- Gỡ khỏi đội: xoá thành viên + lời mời; tài khoản do trung tâm tạo thì máy chủ NexusZone xoá / khoá luôn.

-- Lời mời theo tài khoản NexusZone (email để trống).
alter table public.member_invites add column if not exists nz_user_id uuid;
alter table public.member_invites alter column email drop not null;
alter table public.member_invites drop constraint if exists member_invites_target;
alter table public.member_invites add constraint member_invites_target check (email is not null or nz_user_id is not null);
create unique index if not exists member_invites_pending_nz
  on public.member_invites (coach_id, nz_user_id) where accepted_at is null and nz_user_id is not null;

-- Thành viên đăng nhập bằng tài khoản NexusZone nào (ghi khi nhận lời mời / lần đăng nhập đầu).
alter table public.coach_members add column if not exists nz_user_id uuid;
create index if not exists coach_members_nz on public.coach_members (nz_user_id);

-- Tài khoản NexusZone của đội ngũ, theo trung tâm. created_by_academy: do trung tâm tạo (gỡ khỏi đội thì xoá / khoá
-- tài khoản); false: tài khoản người đó có sẵn (gỡ khỏi đội chỉ mất quyền, tài khoản vẫn còn).
create table if not exists public.staff_accounts (
  coach_id uuid not null references public.coaches (id) on delete cascade,
  nz_user_id uuid not null,
  username text check (char_length(username) <= 40),
  display_name text check (char_length(display_name) <= 80),
  created_by_academy boolean not null default false,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  primary key (coach_id, nz_user_id)
);
alter table public.staff_accounts enable row level security;
drop policy if exists "Team Leader xem tài khoản đội ngũ" on public.staff_accounts;
create policy "Team Leader xem tài khoản đội ngũ" on public.staff_accounts for select to authenticated
  using (public.is_coach_owner(coach_id));
revoke all on public.staff_accounts from public, anon, authenticated;
grant select on public.staff_accounts to authenticated;

-- Nhận lời mời: theo email đã xác nhận (lời mời cũ) hoặc theo tài khoản NexusZone đang đăng nhập (nz_uid()).
-- Đồng thời ghi nz_user_id cho các dòng thành viên của chính mình còn trống (thành viên cũ đăng nhập lần đầu).
create or replace function public.accept_invite()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_nz uuid := public.nz_uid();
  v_email text;
  v_count int := 0;
  r record;
begin
  if v_uid is null then
    return 0;
  end if;
  select lower(u.email) into v_email from auth.users u where u.id = v_uid and u.email_confirmed_at is not null;
  if v_nz is not null then
    update public.coach_members set nz_user_id = v_nz where user_id = v_uid and nz_user_id is null;
  end if;
  for r in
    select i.id, i.coach_id, i.role, i.roles, i.display_name
    from public.member_invites i
    where i.accepted_at is null
      and ((v_email is not null and v_email <> '' and lower(i.email) = v_email) or (v_nz is not null and i.nz_user_id = v_nz))
    order by i.created_at
    for update
  loop
    insert into public.coach_members (coach_id, user_id, role, roles, display_name, email, nz_user_id)
    values (r.coach_id, v_uid, r.role, case when coalesce(array_length(r.roles, 1), 0) = 0 then array[r.role] else r.roles end,
      r.display_name, v_email, v_nz)
    on conflict (coach_id, user_id) do nothing;
    update public.member_invites set accepted_at = now() where id = r.id;
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.accept_invite() from public, anon;
grant execute on function public.accept_invite() to authenticated;

-- Tài khoản NexusZone đang đăng nhập có đang là học viên (đã liên kết) ở trung tâm nào không. Dùng để hiện mục
-- "Học viên" ở nút chọn khu cho người vừa là đội ngũ vừa là học viên (ví dụ coach dùng email cá nhân, vốn đã học ở đây).
create or replace function public.am_student()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.nz_uid() is not null and exists (select 1 from public.students s where s.nz_user_id = public.nz_uid());
$$;
revoke all on function public.am_student() from public, anon;
grant execute on function public.am_student() to authenticated;

-- ================================================================ phía NexusZone (chỉ service_role)

-- Tài khoản Academy p_user có phải Team Leader của trung tâm p_coach không (máy chủ NexusZone kiểm tra trước khi
-- tạo / gỡ tài khoản đội ngũ; p_user lấy từ phiên đăng nhập Academy mà web gửi kèm).
create or replace function public.nz_staff_is_owner(p_user uuid, p_coach uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.coach_members m where m.coach_id = p_coach and m.user_id = p_user and 'chu' = any (m.roles));
$$;

-- Thêm tài khoản NexusZone p_nz_user vào đội (lời mời theo tài khoản; nhận khi người đó đăng nhập lần đầu).
-- Lỗi: bad_roles, already_member, already_invited.
create or replace function public.nz_staff_add(
  p_coach uuid, p_by uuid, p_nz_user uuid, p_username text, p_display text, p_roles text[], p_created boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_roles text[] := array(select distinct x from unnest(coalesce(p_roles, '{}')) x);
begin
  if coalesce(array_length(v_roles, 1), 0) = 0 or not (v_roles <@ array['quan-ly', 'co-dong', 'coach', 'sale', 'tro-giang']::text[]) then
    raise exception 'bad_roles' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.coach_members m where m.coach_id = p_coach and m.nz_user_id = p_nz_user) then
    raise exception 'already_member' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.member_invites i where i.coach_id = p_coach and i.nz_user_id = p_nz_user and i.accepted_at is null) then
    raise exception 'already_invited' using errcode = 'P0001';
  end if;
  insert into public.member_invites (coach_id, email, nz_user_id, role, roles, display_name, created_by)
  values (p_coach, null, p_nz_user,
    (select r from unnest(array['quan-ly', 'co-dong', 'coach', 'sale', 'tro-giang']) r where r = any (v_roles) limit 1),
    v_roles, nullif(left(trim(coalesce(p_display, '')), 80), ''), p_by);
  insert into public.staff_accounts (coach_id, nz_user_id, username, display_name, created_by_academy, created_by)
  values (p_coach, p_nz_user, left(p_username, 40), nullif(left(trim(coalesce(p_display, '')), 80), ''), coalesce(p_created, false), p_by)
  on conflict (coach_id, nz_user_id) do update
    set username = excluded.username, display_name = excluded.display_name, removed_at = null,
        created_by_academy = public.staff_accounts.created_by_academy or excluded.created_by_academy;
  return true;
end;
$$;

-- Gỡ tài khoản NexusZone p_nz_user khỏi đội (thành viên + lời mời đang chờ). Không gỡ Team Leader.
-- Trả {removed, created_by_academy, elsewhere}: elsewhere = còn ở đội trung tâm khác (khi đó không xoá tài khoản).
-- Lỗi: is_owner.
create or replace function public.nz_staff_remove(p_coach uuid, p_by uuid, p_nz_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_members int;
  v_invites int;
  v_created boolean;
begin
  if exists (select 1 from public.coach_members m where m.coach_id = p_coach and m.nz_user_id = p_nz_user and 'chu' = any (m.roles)) then
    raise exception 'is_owner' using errcode = 'P0001';
  end if;
  delete from public.coach_members m where m.coach_id = p_coach and m.nz_user_id = p_nz_user;
  get diagnostics v_members = row_count;
  delete from public.member_invites i where i.coach_id = p_coach and i.nz_user_id = p_nz_user and i.accepted_at is null;
  get diagnostics v_invites = row_count;
  update public.staff_accounts s set removed_at = now() where s.coach_id = p_coach and s.nz_user_id = p_nz_user and s.removed_at is null
    returning s.created_by_academy into v_created;
  return jsonb_build_object(
    'removed', v_members + v_invites > 0 or v_created is not null,
    'created_by_academy', coalesce(v_created, false),
    'elsewhere', exists (select 1 from public.coach_members m where m.nz_user_id = p_nz_user)
      or exists (select 1 from public.staff_accounts s where s.nz_user_id = p_nz_user and s.removed_at is null)
      or exists (select 1 from public.member_invites i where i.nz_user_id = p_nz_user and i.accepted_at is null)
  );
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.nz_staff_is_owner(uuid, uuid)', 'public.nz_staff_add(uuid, uuid, uuid, text, text, text[], boolean)',
    'public.nz_staff_remove(uuid, uuid, uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
end $$;
