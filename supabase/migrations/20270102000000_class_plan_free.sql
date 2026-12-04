-- Giáo án cá nhân hoá (04/12/2026, chủ sản phẩm): có coach không dạy theo giáo án. Khoá chọn "Giáo án cá nhân hoá" thì
-- các buổi chỉ có ngày giờ, không chép nội dung giáo án; nội dung thực tế coach tự ghi ở từng buổi.

alter table public.classes add column if not exists plan_free boolean not null default false;
comment on column public.classes.plan_free is
  'Giáo án cá nhân hoá: true = khoá không theo giáo án nào (buổi không có nội dung soạn sẵn, coach chủ động nội dung).';

-- Khoá cá nhân hoá không lấy nội dung giáo án trung tâm (vd. khi đổi coach chính / xoá giáo án riêng đang dùng).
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
  select k.course_plan_id, k.course_id, k.minutes_per_session, k.plan_free into c from public.classes k where k.id = p_class;
  if not found or c.plan_free then return '[]'::jsonb; end if;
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
revoke all on function public.class_center_lessons(uuid) from public, anon, authenticated;

-- Chọn giáo án cho khoá, thêm lựa chọn cá nhân hoá (p_free). Bản 3 tham số cũ giữ nguyên cho web cũ.
create or replace function public.set_class_plan(p_class uuid, p_course_plan uuid, p_coach_plan uuid, p_free boolean)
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
  if coalesce(p_free, false) then
    update public.classes k set plan_free = true, coach_plan_id = null, course_plan_id = null where k.id = p_class;
    -- Bỏ nội dung soạn sẵn ở các buổi chưa dạy; buổi đã dạy giữ nguyên.
    return public.class_fill_topics(p_class, '[]'::jsonb);
  end if;
  update public.classes k set plan_free = false where k.id = p_class and k.plan_free;
  if p_course_plan is not null and not exists (select 1 from public.course_plans p where p.id = p_course_plan and p.coach_id = v_center) then
    raise exception 'not_found' using errcode = 'P0001';
  end if;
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
revoke all on function public.set_class_plan(uuid, uuid, uuid, boolean) from public, anon;
grant execute on function public.set_class_plan(uuid, uuid, uuid, boolean) to authenticated;

-- Bản 3 tham số (web gọi khi chọn giáo án thường): bỏ trạng thái cá nhân hoá rồi chọn như cũ.
create or replace function public.set_class_plan(p_class uuid, p_course_plan uuid, p_coach_plan uuid)
returns int
language sql
security definer
set search_path = ''
as $$ select public.set_class_plan(p_class, p_course_plan, p_coach_plan, false) $$;
revoke all on function public.set_class_plan(uuid, uuid, uuid) from public, anon;
grant execute on function public.set_class_plan(uuid, uuid, uuid) to authenticated;
