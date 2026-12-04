-- Giáo án riêng của coach (04/12/2026, chủ sản phẩm).
-- Coach hợp tác có thể tự xây giáo án cho học viên của mình thay cho giáo án trung tâm:
--   * Coach viết và sửa giáo án của mình (khu Coach › Giáo án của tôi); duyệt nội dung làm ngoài hệ thống.
--   * Quản lý đào tạo xem toàn bộ (không sửa) và quyết định giáo án cho từng khoá (Phân công khoá / Tạo khoá học).
--   * Giáo án riêng chỉ gắn được vào khoá mà chính coach đó dạy chính; đổi coach chính thì khoá quay về giáo án trung tâm.
--   * Đổi giáo án của khoá: nội dung các buổi chưa dạy đổi theo, buổi đã dạy giữ nguyên.
--   * Coach rời trung tâm: giáo án đi theo coach (xoá khỏi trung tâm), khoá đang dùng quay về giáo án trung tâm.
--   * Người dạy thay chỉ thấy nội dung buổi mình dạy (nội dung đã chép vào class_sessions.topic), không đọc được cả giáo án.
--   * Không ảnh hưởng tiền; trang Academy công khai vẫn chỉ hiện chương trình của khoá học (courses.curriculum).

create table if not exists public.coach_plans (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 2 and 120),
  course_id uuid references public.courses (id) on delete set null,
  minutes int not null default 90 check (minutes in (60, 90, 120)),
  audience text not null default 'moi' check (audience in ('moi', 'the-thao', 'nang-khieu', 'khac')),
  note text check (note is null or char_length(note) <= 300),
  lessons jsonb not null default '[]' check (jsonb_typeof(lessons) = 'array' and jsonb_array_length(lessons) <= 60),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists coach_plans_coach_idx on public.coach_plans (coach_id);
create index if not exists coach_plans_owner_idx on public.coach_plans (owner_id);
create index if not exists coach_plans_course_idx on public.coach_plans (course_id);
comment on table public.coach_plans is 'Giáo án riêng do coach tự xây (owner_id). Coach sửa; Quản lý đào tạo chỉ xem và chọn cho khoá. Coach rời trung tâm thì xoá.';

drop trigger if exists coach_plans_touch on public.coach_plans;
create trigger coach_plans_touch before update on public.coach_plans
  for each row execute function public.touch_updated_at();

alter table public.coach_plans enable row level security;
drop policy if exists "Coach và quản lý xem giáo án riêng" on public.coach_plans;
create policy "Coach và quản lý xem giáo án riêng" on public.coach_plans
  for select to authenticated
  using ((owner_id = auth.uid() and public.is_coach_member(coach_id)) or public.has_any_role(coach_id, array['chu', 'quan-ly']));
drop policy if exists "Coach thêm giáo án riêng" on public.coach_plans;
create policy "Coach thêm giáo án riêng" on public.coach_plans
  for insert to authenticated with check (owner_id = auth.uid() and public.is_coach_member(coach_id));
drop policy if exists "Coach sửa giáo án riêng" on public.coach_plans;
create policy "Coach sửa giáo án riêng" on public.coach_plans
  for update to authenticated
  using (owner_id = auth.uid() and public.is_coach_member(coach_id))
  with check (owner_id = auth.uid() and public.is_coach_member(coach_id));
drop policy if exists "Coach xoá giáo án riêng" on public.coach_plans;
create policy "Coach xoá giáo án riêng" on public.coach_plans
  for delete to authenticated using (owner_id = auth.uid() and public.is_coach_member(coach_id));

-- Giáo án của khoá: course_plan_id = giáo án trung tâm đã chọn (null = tự chọn theo số buổi + thời lượng),
-- coach_plan_id = giáo án riêng của coach chính (null = dùng giáo án trung tâm).
alter table public.classes add column if not exists course_plan_id uuid references public.course_plans (id) on delete set null;
alter table public.classes add column if not exists coach_plan_id uuid references public.coach_plans (id) on delete set null;
create index if not exists classes_course_plan_idx on public.classes (course_plan_id);
create index if not exists classes_coach_plan_idx on public.classes (coach_plan_id);
comment on column public.classes.course_plan_id is 'Giáo án trung tâm của khoá (null = tự chọn theo số buổi + thời lượng).';
comment on column public.classes.coach_plan_id is 'Giáo án riêng của coach chính đang dùng cho khoá (null = giáo án trung tâm).';

-- Nội dung giáo án trung tâm của khoá: giáo án đã chọn; không có thì giáo án cùng thời lượng gần số buổi nhất
-- (ưu tiên học viên mới — như pickPlan() ở src/lib/course-plans.ts); không có nữa thì chương trình của khoá học.
create or replace function public.class_center_lessons(p_class uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c record;
  n int;
  v jsonb;
begin
  select k.course_plan_id, k.course_id, k.minutes_per_session into c from public.classes k where k.id = p_class;
  if not found then return '[]'::jsonb; end if;
  if c.course_plan_id is not null then
    select p.lessons into v from public.course_plans p where p.id = c.course_plan_id;
    if v is not null then return v; end if;
  end if;
  if c.course_id is null then return '[]'::jsonb; end if;
  select count(*) into n from public.class_sessions s where s.class_id = p_class and s.kind = 'day' and s.status <> 'huy';
  select p.lessons into v from public.course_plans p
    where p.course_id = c.course_id
    order by (p.minutes = coalesce(c.minutes_per_session, 120)) desc, abs(p.sessions - n), (p.audience = 'moi') desc, p.sessions
    limit 1;
  if v is not null then return v; end if;
  select co.curriculum into v from public.courses co where co.id = c.course_id;
  return coalesce(v, '[]'::jsonb);
end;
$$;

-- Chép nội dung giáo án vào các buổi CHƯA dạy của khoá (buổi đã dạy giữ nguyên). Buổi thứ n lấy bài thứ n.
create or replace function public.class_fill_topics(p_class uuid, p_lessons jsonb)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare n int;
begin
  update public.class_sessions s
    set topic = nullif(left(coalesce(p_lessons -> (s.seq - 1) ->> 'content', ''), 200), '')
    where s.class_id = p_class and s.kind = 'day' and s.status = 'du-kien' and s.starts_at > now() and s.seq is not null;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.class_center_lessons(uuid) from public, anon, authenticated;
revoke all on function public.class_fill_topics(uuid, jsonb) from public, anon, authenticated;

-- Quản lý đào tạo chọn giáo án cho khoá: p_coach_plan (giáo án riêng của coach chính) hoặc giáo án trung tâm p_course_plan
-- (null = tự chọn). Trả số buổi chưa dạy đã đổi nội dung.
create or replace function public.set_class_plan(p_class uuid, p_course_plan uuid, p_coach_plan uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_center uuid;
  v_lessons jsonb;
begin
  select k.coach_id into v_center from public.classes k where k.id = p_class;
  if v_center is null or not public.has_any_role(v_center, array['chu', 'quan-ly']) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_course_plan is not null and not exists (select 1 from public.course_plans p where p.id = p_course_plan and p.coach_id = v_center) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
  -- Trigger classes_plan_guard kiểm giáo án riêng thuộc coach chính của khoá.
  update public.classes k
    set coach_plan_id = p_coach_plan,
        course_plan_id = case when p_coach_plan is null then p_course_plan else k.course_plan_id end
    where k.id = p_class;
  if p_coach_plan is not null then
    select p.lessons into v_lessons from public.coach_plans p where p.id = p_coach_plan;
  else
    v_lessons := public.class_center_lessons(p_class);
  end if;
  return public.class_fill_topics(p_class, coalesce(v_lessons, '[]'::jsonb));
end;
$$;
revoke all on function public.set_class_plan(uuid, uuid, uuid) from public, anon;
grant execute on function public.set_class_plan(uuid, uuid, uuid) to authenticated;

-- Coach sửa giáo án đang dùng: các buổi chưa dạy của những khoá dùng giáo án này lấy nội dung mới.
create or replace function public.refresh_coach_plan_topics(p_plan uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_lessons jsonb;
  k record;
  n int := 0;
begin
  select p.lessons into v_lessons from public.coach_plans p where p.id = p_plan and p.owner_id = auth.uid();
  if v_lessons is null then return 0; end if;
  for k in select c.id from public.classes c where c.coach_plan_id = p_plan loop
    n := n + public.class_fill_topics(k.id, v_lessons);
  end loop;
  return n;
end;
$$;
revoke all on function public.refresh_coach_plan_topics(uuid) from public, anon;
grant execute on function public.refresh_coach_plan_topics(uuid) to authenticated;

-- Giáo án riêng chỉ gắn vào khoá mà chủ giáo án dạy chính. Đổi coach chính → khoá quay về giáo án trung tâm.
create or replace function public.classes_plan_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare v_owner uuid;
begin
  if new.coach_plan_id is null then return new; end if;
  select p.owner_id into v_owner from public.coach_plans p where p.id = new.coach_plan_id and p.coach_id = new.coach_id;
  if v_owner is not null and v_owner = new.main_coach_id then return new; end if;
  if tg_op = 'UPDATE' and new.coach_plan_id is not distinct from old.coach_plan_id then
    new.coach_plan_id := null;
    perform public.class_fill_topics(new.id, public.class_center_lessons(new.id));
    return new;
  end if;
  raise exception 'coach_plan_owner' using errcode = 'P0001', hint = 'Giáo án riêng chỉ chọn được cho khoá mà coach đó dạy chính.';
end;
$$;
drop trigger if exists classes_plan_guard on public.classes;
create trigger classes_plan_guard before insert or update of coach_plan_id, main_coach_id on public.classes
  for each row execute function public.classes_plan_guard();

-- Xoá giáo án riêng (coach tự xoá hoặc rời trung tâm): khoá đang dùng quay về giáo án trung tâm.
create or replace function public.coach_plans_before_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare k record;
begin
  for k in select c.id from public.classes c where c.coach_plan_id = old.id loop
    update public.classes c set coach_plan_id = null where c.id = k.id;
    perform public.class_fill_topics(k.id, public.class_center_lessons(k.id));
  end loop;
  return old;
end;
$$;
drop trigger if exists coach_plans_before_delete on public.coach_plans;
create trigger coach_plans_before_delete before delete on public.coach_plans
  for each row execute function public.coach_plans_before_delete();

-- Coach rời trung tâm (nz_staff_remove xoá coach_members): giáo án đi theo coach.
create or replace function public.coach_members_drop_plans()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.coach_plans p where p.coach_id = old.coach_id and p.owner_id = old.user_id;
  return old;
end;
$$;
drop trigger if exists coach_members_drop_plans on public.coach_members;
create trigger coach_members_drop_plans after delete on public.coach_members
  for each row execute function public.coach_members_drop_plans();

revoke all on function public.classes_plan_guard() from public, anon, authenticated;
revoke all on function public.coach_plans_before_delete() from public, anon, authenticated;
revoke all on function public.coach_members_drop_plans() from public, anon, authenticated;
