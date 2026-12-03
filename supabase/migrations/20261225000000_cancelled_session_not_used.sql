-- Buổi đã huỷ không trừ vào gói (chủ sản phẩm, 03/12/2026): điểm danh ghi trước khi huỷ buổi vẫn còn trong bảng,
-- trước đây vẫn bị đếm là "đã học" (khu học viên hiện Còn 9/10 buổi, Tiến độ 10% dù buổi 1 đã huỷ).
-- Chỉ thêm điều kiện cs.status <> 'huy'; phần còn lại giữ nguyên. Chạy lại nhiều lần cũng không sao.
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
    and cs.status <> 'huy'
    and (a.enrollment_id = e.id or (a.enrollment_id is null and cs.class_id = e.class_id))
    and a.status = any (public.deducted_statuses(e.coach_id));
$$;
revoke all on function public.enrollment_used(uuid) from public, anon, authenticated;
