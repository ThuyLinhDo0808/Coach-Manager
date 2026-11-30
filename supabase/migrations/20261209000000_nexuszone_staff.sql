-- Một cửa đăng nhập + tài khoản đội ngũ do Admin NexusZone quản lý.
-- • Mọi người (học viên, coach, đội ngũ) đăng nhập bằng tài khoản NexusZone ngay trên trang /dang-nhap.
-- • Đội ngũ không tự đăng ký: Admin NexusZone (phần mềm NexusZone Admin — Chủ hoặc nhân viên có quyền Academy) tạo
--   tài khoản cho thành viên mới / thêm tài khoản có sẵn / đổi vai trò / gỡ khỏi đội. Máy chủ NexusZone gọi các hàm
--   nz_staff_* dưới đây (chỉ khoá máy chủ gọi được). Trên web không ai tạo / gỡ / đổi vai trò nữa.
-- • Bỏ vai trò Team Leader: gộp với Quản lý đào tạo thành MỘT vai trò quản lý toàn quyền vận hành trung tâm.
--   Trong database vai trò này giữ mã 'chu' (để mọi quyền / RLS cũ chạy nguyên), hiển thị "Quản lý đào tạo";
--   mã 'quan-ly' cũ được đổi sang 'chu' và không cấp mới nữa.
-- • Lời mời nối theo mã người chơi NexusZone (nz_user_id), không theo email.

-- Gộp Quản lý đào tạo cũ ('quan-ly') vào vai trò quản lý toàn quyền ('chu').
update public.coach_members
  set roles = array(select distinct case r when 'quan-ly' then 'chu' else r end from unnest(roles) r)
  where 'quan-ly' = any (roles);
update public.member_invites
  set roles = array(select distinct case r when 'quan-ly' then 'chu' else r end from unnest(roles) r)
  where 'quan-ly' = any (roles);
alter table public.member_invites drop constraint if exists member_invites_roles_check;
alter table public.member_invites add constraint member_invites_roles_check
  check (roles <@ array['chu', 'quan-ly', 'co-dong', 'coach', 'sale', 'tro-giang']::text[]);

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

-- Tài khoản NexusZone của đội ngũ, theo trung tâm. created_by_academy: do Admin tạo cho trung tâm (gỡ khỏi đội thì
-- xoá / khoá tài khoản); false: tài khoản người đó có sẵn (gỡ khỏi đội chỉ mất quyền, tài khoản vẫn còn).
create table if not exists public.staff_accounts (
  coach_id uuid not null references public.coaches (id) on delete cascade,
  nz_user_id uuid not null,
  username text check (char_length(username) <= 40),
  display_name text check (char_length(display_name) <= 80),
  created_by_academy boolean not null default false,
  -- Người bên NexusZone đã thêm (email trong phần mềm Admin).
  added_by text check (char_length(added_by) <= 200),
  created_at timestamptz not null default now(),
  removed_at timestamptz,
  primary key (coach_id, nz_user_id)
);
alter table public.staff_accounts enable row level security;
drop policy if exists "Quản lý xem tài khoản đội ngũ" on public.staff_accounts;
create policy "Quản lý xem tài khoản đội ngũ" on public.staff_accounts for select to authenticated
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

-- Danh sách trung tâm (phần mềm Admin chọn trung tâm để quản lý đội ngũ).
create or replace function public.nz_staff_centers()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'slug', c.slug, 'name', c.display_name) order by c.display_name), '[]'::jsonb)
  from public.coaches c;
$$;

-- Đội ngũ một trung tâm: thành viên + người chờ đăng nhập lần đầu. Không trả email của tài khoản NexusZone có sẵn.
create or replace function public.nz_staff_list(p_coach uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'members', coalesce((select jsonb_agg(jsonb_build_object(
        'user_id', m.user_id, 'nz_user_id', m.nz_user_id, 'display_name', m.display_name,
        'roles', m.roles, 'created_at', m.created_at,
        'username', s.username, 'created_by_academy', coalesce(s.created_by_academy, false)
      ) order by m.created_at)
      from public.coach_members m
      left join public.staff_accounts s on s.coach_id = m.coach_id and s.nz_user_id = m.nz_user_id
      where m.coach_id = p_coach), '[]'::jsonb),
    'pending', coalesce((select jsonb_agg(jsonb_build_object(
        'nz_user_id', i.nz_user_id, 'display_name', i.display_name, 'roles', i.roles, 'created_at', i.created_at,
        'username', s.username, 'created_by_academy', coalesce(s.created_by_academy, false), 'legacy_email', i.nz_user_id is null
      ) order by i.created_at)
      from public.member_invites i
      left join public.staff_accounts s on s.coach_id = i.coach_id and s.nz_user_id = i.nz_user_id
      where i.coach_id = p_coach and i.accepted_at is null), '[]'::jsonb)
  );
$$;

-- Vai trò hợp lệ cấp mới: 'quan-ly' cũ đổi thành 'chu' (Quản lý đào tạo). Lỗi: bad_roles.
create or replace function public.nz_staff_roles(p_roles text[])
returns text[]
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text[] := array(select distinct case r when 'quan-ly' then 'chu' else r end from unnest(coalesce(p_roles, '{}')) r);
begin
  if coalesce(array_length(v, 1), 0) = 0 or not (v <@ array['chu', 'co-dong', 'coach', 'sale', 'tro-giang']::text[]) then
    raise exception 'bad_roles' using errcode = 'P0001';
  end if;
  return v;
end;
$$;

-- Thêm tài khoản NexusZone p_nz_user vào đội (lời mời theo tài khoản; nhận khi người đó đăng nhập lần đầu).
-- p_by: người làm bên NexusZone (email, ghi nhật ký). Lỗi: bad_roles, already_member, already_invited, coach_not_found.
create or replace function public.nz_staff_add(
  p_coach uuid, p_by text, p_nz_user uuid, p_username text, p_display text, p_roles text[], p_created boolean
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_roles text[] := public.nz_staff_roles(p_roles);
begin
  if not exists (select 1 from public.coaches c where c.id = p_coach) then
    raise exception 'coach_not_found' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.coach_members m where m.coach_id = p_coach and m.nz_user_id = p_nz_user) then
    raise exception 'already_member' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.member_invites i where i.coach_id = p_coach and i.nz_user_id = p_nz_user and i.accepted_at is null) then
    raise exception 'already_invited' using errcode = 'P0001';
  end if;
  -- Cột role của lời mời chỉ nhận mã cũ: vai trò quản lý ghi 'quan-ly' (roles vẫn là 'chu').
  insert into public.member_invites (coach_id, email, nz_user_id, role, roles, display_name)
  values (p_coach, null, p_nz_user,
    (select case r when 'chu' then 'quan-ly' else r end from unnest(array['chu', 'co-dong', 'coach', 'sale', 'tro-giang']) r where r = any (v_roles) limit 1),
    v_roles, nullif(left(trim(coalesce(p_display, '')), 80), ''));
  insert into public.staff_accounts (coach_id, nz_user_id, username, display_name, created_by_academy, added_by)
  values (p_coach, p_nz_user, left(p_username, 40), nullif(left(trim(coalesce(p_display, '')), 80), ''), coalesce(p_created, false), left(p_by, 200))
  on conflict (coach_id, nz_user_id) do update
    set username = excluded.username, display_name = excluded.display_name, removed_at = null, added_by = excluded.added_by,
        created_by_academy = public.staff_accounts.created_by_academy or excluded.created_by_academy;
  return true;
end;
$$;

-- Đổi vai trò (và tên hiển thị nếu có) của thành viên hoặc người chờ đăng nhập lần đầu.
-- Tìm theo p_nz_user (tài khoản NexusZone) hoặc p_user (tài khoản web, thành viên cũ chưa đăng nhập NexusZone).
-- Lỗi: bad_roles, not_found.
create or replace function public.nz_staff_set_roles(p_coach uuid, p_nz_user uuid, p_user uuid, p_roles text[], p_display text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_roles text[] := public.nz_staff_roles(p_roles);
  v_name text := nullif(left(trim(coalesce(p_display, '')), 80), '');
  v_n int;
begin
  update public.coach_members m set roles = v_roles, display_name = coalesce(v_name, m.display_name)
    where m.coach_id = p_coach and ((p_nz_user is not null and m.nz_user_id = p_nz_user) or (p_user is not null and m.user_id = p_user));
  get diagnostics v_n = row_count;
  if v_n = 0 and p_nz_user is not null then
    update public.member_invites i set roles = v_roles, display_name = coalesce(v_name, i.display_name),
        role = (select case r when 'chu' then 'quan-ly' else r end from unnest(array['chu', 'co-dong', 'coach', 'sale', 'tro-giang']) r where r = any (v_roles) limit 1)
      where i.coach_id = p_coach and i.nz_user_id = p_nz_user and i.accepted_at is null;
    get diagnostics v_n = row_count;
  end if;
  if v_n = 0 then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  return true;
end;
$$;

-- Gỡ khỏi đội (thành viên + lời mời đang chờ), theo p_nz_user hoặc p_user.
-- Trả {removed, created_by_academy, elsewhere}: elsewhere = còn ở đội trung tâm khác (khi đó không xoá tài khoản).
create or replace function public.nz_staff_remove(p_coach uuid, p_nz_user uuid, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nz uuid := p_nz_user;
  v_members int;
  v_invites int := 0;
  v_created boolean;
begin
  if v_nz is null and p_user is not null then
    select m.nz_user_id into v_nz from public.coach_members m where m.coach_id = p_coach and m.user_id = p_user;
  end if;
  delete from public.coach_members m
    where m.coach_id = p_coach and ((v_nz is not null and m.nz_user_id = v_nz) or (p_user is not null and m.user_id = p_user));
  get diagnostics v_members = row_count;
  if v_nz is not null then
    delete from public.member_invites i where i.coach_id = p_coach and i.nz_user_id = v_nz and i.accepted_at is null;
    get diagnostics v_invites = row_count;
    update public.staff_accounts s set removed_at = now() where s.coach_id = p_coach and s.nz_user_id = v_nz and s.removed_at is null
      returning s.created_by_academy into v_created;
  end if;
  return jsonb_build_object(
    'removed', v_members + v_invites > 0 or v_created is not null,
    'nz_user_id', v_nz,
    'created_by_academy', coalesce(v_created, false),
    'elsewhere', v_nz is not null and (
      exists (select 1 from public.coach_members m where m.nz_user_id = v_nz)
      or exists (select 1 from public.staff_accounts s where s.nz_user_id = v_nz and s.removed_at is null)
      or exists (select 1 from public.member_invites i where i.nz_user_id = v_nz and i.accepted_at is null))
  );
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.nz_staff_centers()', 'public.nz_staff_list(uuid)', 'public.nz_staff_roles(text[])',
    'public.nz_staff_add(uuid, text, uuid, text, text, text[], boolean)',
    'public.nz_staff_set_roles(uuid, uuid, uuid, text[], text)', 'public.nz_staff_remove(uuid, uuid, uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
end $$;

-- ================================================================ Sale xác nhận tiền
-- Sale là người xác nhận đã nhận tiền (đối chiếu ảnh chuyển khoản / sao kê / SePay); Quản lý đào tạo vẫn làm được.
create or replace function public.confirm_offer(p_offer uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.offers;
  v_student uuid;
begin
  select * into v from public.offers where id = p_offer for update;
  if v.id is null or v.status not in ('cho', 'da-bao') then
    raise exception 'offer_not_open';
  end if;
  if not public.has_any_role(v.coach_id, array['chu', 'quan-ly', 'sale']) then
    raise exception 'owner_only' using errcode = '42501';
  end if;
  v_student := public.close_lead(v.lead_id, v.class_id, v.amount, coalesce(v.closer_id, v.created_by));
  update public.offers set status = 'da-xac-nhan', confirmed_at = now() where id = p_offer;
  if v.pay_now > 0 then
    insert into public.ledger (coach_id, kind, category, amount, description, student_id, class_id, offer_id, recorded_by)
    values (
      v.coach_id, 'thu', case when v.pay_now < v.amount then 'tien-coc' else 'tien-goi' end, v.pay_now,
      left(v.title || ' · ' || (select full_name from public.leads where id = v.lead_id), 200),
      v_student, v.class_id, v.id, (select auth.uid())
    );
  end if;
  return v_student;
end;
$$;

-- Email "học viên báo đã chuyển khoản": gửi sale phụ trách nhu cầu (chưa giao ai thì mọi sale) + quản lý đào tạo.
create or replace function public.notify_payment_reported()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_name text;
  v_sale uuid;
  v_html text;
begin
  if new.status <> 'da-bao' or old.status = 'da-bao' or not public.notify_email_on(new.coach_id, 'payment_proof') then
    return null;
  end if;
  select full_name, assigned_to into v_name, v_sale from public.leads where id = new.lead_id;
  v_html := '<p><b>' || public.nz_html(coalesce(v_name, 'Học viên')) || '</b> báo đã chuyển khoản <b>'
    || to_char(new.pay_now, 'FM999G999G999') || ' đ</b> cho ' || public.nz_html(new.title) || '.</p>'
    || '<p>Nội dung chuyển khoản: ' || public.nz_html(new.memo) || '<br>'
    || case when new.proof_path is not null then 'Có ảnh chuyển khoản.' else 'Không có ảnh — đối chiếu sao kê.' end || '</p>'
    || '<p><a href="' || public.notify_site() || '/quan-ly/nhu-cau?id=' || new.lead_id || '#chi-tiet">Kiểm tra và xác nhận</a></p>';
  for r in
    select distinct u.email from public.coach_members m join auth.users u on u.id = m.user_id
    where m.coach_id = new.coach_id and (
      m.roles && array['chu', 'quan-ly']
      or ('sale' = any (m.roles) and (v_sale is null or m.user_id = v_sale))
    )
  loop
    perform public.send_email(new.coach_id, 'payment_proof', new.id::text, r.email, 'Học viên báo đã chuyển khoản: ' || coalesce(v_name, new.title), v_html);
  end loop;
  return null;
exception when others then
  return null;
end;
$$;

-- Sale xem ảnh chuyển khoản của offer (chung-tu/<coach_id>/offer/…) để xác nhận tiền; chứng từ khác vẫn chỉ quản lý / cổ đông.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    drop policy if exists "Sale xem ảnh chuyển khoản" on storage.objects;
    create policy "Sale xem ảnh chuyển khoản" on storage.objects for select to authenticated
      using (
        bucket_id = 'chung-tu' and (storage.foldername(name))[2] = 'offer'
        and public.has_any_role(((storage.foldername(name))[1])::uuid, array['sale'])
      );
  end if;
end $$;
