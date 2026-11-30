-- Cài đặt chỉ Admin NexusZone được sửa (phần mềm NexusZone Admin → máy chủ NexusZone → các hàm nz_center_* dưới đây):
--   • Thông tin trung tâm: tên, mã (slug), logo, câu giới thiệu ngắn, khu vực
--   • Tài khoản nhận tiền: settings.payout, settings.collect
--   • Email thông báo: settings.notify
--   • Tỉ lệ chia & cổ đông: bảng split_rules
-- Trên web, Quản lý đào tạo chỉ xem các mục này. Giới thiệu dài, số liệu, liên hệ, sân, khoá học, mẫu tin, quy định lớp
-- học vẫn do Quản lý đào tạo sửa trên web.

-- Người đăng nhập web (auth.uid() có giá trị) không đổi được các cột / nhóm cài đặt đã khoá. Khoá máy chủ (không có
-- auth.uid()) thì qua.
create or replace function public.guard_center_locked()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    return new;
  end if;
  if new.display_name is distinct from old.display_name or new.slug is distinct from old.slug
     or new.avatar_url is distinct from old.avatar_url or new.tagline is distinct from old.tagline
     or new.area is distinct from old.area
     or (new.settings -> 'payout') is distinct from (old.settings -> 'payout')
     or (new.settings -> 'collect') is distinct from (old.settings -> 'collect')
     or (new.settings -> 'notify') is distinct from (old.settings -> 'notify') then
    raise exception 'admin_only' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists coaches_guard_locked on public.coaches;
create trigger coaches_guard_locked before update on public.coaches
  for each row execute function public.guard_center_locked();

-- Tỉ lệ chia: web chỉ đọc.
drop policy if exists "Coach chủ quản lý tỉ lệ" on public.split_rules;
revoke insert, update, delete on public.split_rules from authenticated;

-- ================================================================ phía NexusZone (chỉ service_role)

-- Toàn bộ phần Admin quản lý của một trung tâm.
create or replace function public.nz_center_get(p_coach uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', c.id, 'slug', c.slug, 'display_name', c.display_name, 'tagline', c.tagline, 'area', c.area, 'avatar_url', c.avatar_url,
    'payout', coalesce(c.settings -> 'payout', '{}'::jsonb),
    'collect', coalesce(c.settings -> 'collect', '{}'::jsonb),
    'notify', coalesce(c.settings -> 'notify', '{}'::jsonb),
    'split_rules', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'effective_from', r.effective_from, 'sale_bp', r.sale_bp, 'coach_bp', r.coach_bp, 'reserve_bp', r.reserve_bp,
        'ops_bp', r.ops_bp, 'dev_bp', r.dev_bp, 'shareholders', r.shareholders, 'note', r.note) order by r.effective_from desc)
      from public.split_rules r where r.coach_id = c.id), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'display_name', m.display_name, 'roles', m.roles) order by m.created_at)
      from public.coach_members m where m.coach_id = c.id), '[]'::jsonb)
  )
  from public.coaches c where c.id = p_coach;
$$;

-- Sửa thông tin trung tâm / tài khoản nhận tiền / email thông báo. p chỉ chứa khoá cần đổi:
-- display_name, tagline, area, avatar_url (chuỗi; rỗng = xoá), payout, collect, notify (object, thay cả nhóm).
-- Lỗi: coach_not_found, bad_name, bad_logo.
create or replace function public.nz_center_update(p_coach uuid, p jsonb)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  c public.coaches;
  v_name text;
  v_logo text;
  v_settings jsonb;
  k text;
begin
  select * into c from public.coaches where id = p_coach for update;
  if c.id is null then
    raise exception 'coach_not_found' using errcode = 'P0001';
  end if;
  v_name := case when p ? 'display_name' then trim(p ->> 'display_name') else c.display_name end;
  if v_name is null or char_length(v_name) not between 2 and 60 then
    raise exception 'bad_name' using errcode = 'P0001';
  end if;
  v_logo := case when p ? 'avatar_url' then nullif(trim(p ->> 'avatar_url'), '') else c.avatar_url end;
  if v_logo is not null and (v_logo !~* '^https://\S+$' or char_length(v_logo) > 500) then
    raise exception 'bad_logo' using errcode = 'P0001';
  end if;
  v_settings := coalesce(c.settings, '{}'::jsonb);
  foreach k in array array['payout', 'collect', 'notify'] loop
    if p ? k and jsonb_typeof(p -> k) = 'object' then
      v_settings := jsonb_set(v_settings, array[k], p -> k, true);
    end if;
  end loop;
  update public.coaches set
    display_name = v_name,
    tagline = case when p ? 'tagline' then nullif(left(trim(p ->> 'tagline'), 120), '') else tagline end,
    area = case when p ? 'area' then nullif(left(trim(p ->> 'area'), 80), '') else area end,
    avatar_url = v_logo,
    settings = v_settings
  where id = p_coach;
  return true;
end;
$$;

-- Thêm / thay tỉ lệ chia có hiệu lực từ một ngày (trigger check_split_rule kiểm tra tổng 100%).
-- Lỗi: coach_not_found, bad_rule (thiếu ngày), và lỗi của check_split_rule.
create or replace function public.nz_split_rule_set(p_coach uuid, p jsonb)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not exists (select 1 from public.coaches c where c.id = p_coach) then
    raise exception 'coach_not_found' using errcode = 'P0001';
  end if;
  if coalesce(p ->> 'effective_from', '') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'bad_rule' using errcode = 'P0001';
  end if;
  insert into public.split_rules (coach_id, effective_from, sale_bp, coach_bp, reserve_bp, ops_bp, dev_bp, shareholders, note)
  values (p_coach, (p ->> 'effective_from')::date, (p ->> 'sale_bp')::int, (p ->> 'coach_bp')::int, (p ->> 'reserve_bp')::int,
    (p ->> 'ops_bp')::int, (p ->> 'dev_bp')::int, coalesce(p -> 'shareholders', '[]'::jsonb), nullif(left(trim(coalesce(p ->> 'note', '')), 300), ''))
  on conflict (coach_id, effective_from) do update
    set sale_bp = excluded.sale_bp, coach_bp = excluded.coach_bp, reserve_bp = excluded.reserve_bp, ops_bp = excluded.ops_bp,
        dev_bp = excluded.dev_bp, shareholders = excluded.shareholders, note = excluded.note
  returning id into v_id;
  return v_id;
end;
$$;

-- Xoá một tỉ lệ; luôn giữ ít nhất một. Lỗi: last_rule.
create or replace function public.nz_split_rule_delete(p_coach uuid, p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.split_rules r where r.coach_id = p_coach) <= 1 then
    raise exception 'last_rule' using errcode = 'P0001';
  end if;
  delete from public.split_rules r where r.coach_id = p_coach and r.id = p_id;
  return found;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array[
    'public.nz_center_get(uuid)', 'public.nz_center_update(uuid, jsonb)',
    'public.nz_split_rule_set(uuid, jsonb)', 'public.nz_split_rule_delete(uuid, uuid)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    if exists (select 1 from pg_roles where rolname = 'service_role') then
      execute format('grant execute on function %s to service_role', f);
    end if;
  end loop;
end $$;
