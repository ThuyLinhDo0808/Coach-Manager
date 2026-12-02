-- Danh sách học viên (chủ sản phẩm, 02/12/2026): thêm khu vực sinh sống và "trình độ" do coach chấm.
-- 1) students.area: khu vực sinh sống (gõ tay; học viên từ form nhu cầu thì web hiện khu vực của nhu cầu nếu chưa có).
-- 2) enrollments.level_start / level_end: trình độ coach chấm lúc bắt đầu và kết thúc khoá (thang 1.0–5.5, bước 0.5)
--    để so sánh trước / sau khoá. Coach dạy lớp đó (coach chính, trợ giảng, người đứng buổi) hoặc quản lý đào tạo được chấm
--    qua set_enrollment_level().
alter table public.students add column if not exists area text check (area is null or char_length(area) <= 80);
alter table public.enrollments add column if not exists level_start numeric(2,1) check (level_start is null or (level_start between 1 and 6));
alter table public.enrollments add column if not exists level_end numeric(2,1) check (level_end is null or (level_end between 1 and 6));

create or replace function public.set_enrollment_level(p_enrollment uuid, p_start numeric, p_end numeric)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.enrollments;
  c public.classes;
  me uuid := (select auth.uid());
begin
  select * into e from public.enrollments where id = p_enrollment;
  if e.id is null then
    raise exception 'enrollment_not_found' using errcode = 'P0002';
  end if;
  select * into c from public.classes where id = e.class_id;
  if me is null or not coalesce(
    public.has_any_role(e.coach_id, array['chu', 'quan-ly'])
    or c.main_coach_id = me or c.assistant_id = me
    or exists (select 1 from public.class_sessions s where s.class_id = c.id and (s.teacher_id = me or s.assistant_id = me)),
    false
  ) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if (p_start is not null and (p_start < 1 or p_start > 6)) or (p_end is not null and (p_end < 1 or p_end > 6)) then
    raise exception 'bad_level' using errcode = 'P0001';
  end if;
  update public.enrollments set level_start = p_start, level_end = p_end where id = e.id;
end;
$$;
revoke all on function public.set_enrollment_level(uuid, numeric, numeric) from public, anon;
grant execute on function public.set_enrollment_level(uuid, numeric, numeric) to authenticated;
