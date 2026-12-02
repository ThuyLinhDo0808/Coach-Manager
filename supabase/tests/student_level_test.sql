-- Kiểm tra trình độ đầu / cuối khoá do coach chấm (20261216000000_student_level.sql). Huỷ ở cuối.
begin;
insert into auth.users (id, email) values
  ('a2000000-0000-0000-0000-000000000001', 'chu@test.local'),
  ('a2000000-0000-0000-0000-000000000002', 'coach@test.local'),
  ('a2000000-0000-0000-0000-000000000003', 'coach2@test.local');
insert into public.coaches (id, slug, display_name) values ('c2000000-0000-0000-0000-000000000001', 'thu-trinh-do', 'Trung tâm thử');
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000001', 'owner', '{chu}', 'Quản lý'),
  ('c2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000002', 'sale', '{coach}', 'Hùng'),
  ('c2000000-0000-0000-0000-000000000001', 'a2000000-0000-0000-0000-000000000003', 'sale', '{coach}', 'Nam');
insert into public.students (id, coach_id, full_name, area) values ('e2000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000001', 'Học viên', 'Cầu Giấy');
insert into public.classes (id, coach_id, title, main_coach_id) values ('b2000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000001', 'Lớp', 'a2000000-0000-0000-0000-000000000002');
insert into public.enrollments (id, coach_id, class_id, student_id) values
  ('f2000000-0000-0000-0000-000000000001', 'c2000000-0000-0000-0000-000000000001', 'b2000000-0000-0000-0000-000000000001', 'e2000000-0000-0000-0000-000000000001');

set local role authenticated;
set local request.jwt.claim.sub = 'a2000000-0000-0000-0000-000000000002';
do $$ begin
  perform public.set_enrollment_level('f2000000-0000-0000-0000-000000000001', 2.5, null);
  begin
    perform public.set_enrollment_level('f2000000-0000-0000-0000-000000000001', 7, null);
    assert false, 'ngoài thang bị chặn';
  exception when others then assert sqlerrm like '%bad_level%', sqlerrm;
  end;
end $$;
set local request.jwt.claim.sub = 'a2000000-0000-0000-0000-000000000003';
do $$ begin
  begin
    perform public.set_enrollment_level('f2000000-0000-0000-0000-000000000001', 3, 3.5);
    assert false, 'coach không dạy lớp không chấm được';
  exception when others then assert sqlerrm like '%not_allowed%', sqlerrm;
  end;
end $$;
set local request.jwt.claim.sub = 'a2000000-0000-0000-0000-000000000001';
do $$ begin perform public.set_enrollment_level('f2000000-0000-0000-0000-000000000001', 2.5, 3.5); end $$;
reset role;
do $$ begin
  assert (select level_start = 2.5 and level_end = 3.5 from public.enrollments where id = 'f2000000-0000-0000-0000-000000000001'), 'đã lưu';
end $$;
rollback;
