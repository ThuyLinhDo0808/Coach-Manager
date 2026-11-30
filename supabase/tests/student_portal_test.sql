-- Kiểm tra khu học viên (20261201000000_student_portal.sql). Trong giao dịch, huỷ ở cuối.
-- Postgres thử cần auth.jwt() đọc request.jwt.claims (Supabase có sẵn).
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'chu@test.local'),
  ('a0000000-0000-0000-0000-000000000009', 'hocvien@test.local'),
  ('a0000000-0000-0000-0000-000000000008', 'nguoila@test.local');
insert into public.coaches (id, slug, display_name, accepting_students, settings) values
  ('c0000000-0000-0000-0000-000000000001', 'thu-hv', 'Trung tâm thử', true, '{"rules": {"notice_hours": 12}}');
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu,coach}', 'Trung');
insert into public.classes (id, coach_id, title, main_coach_id) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Lớp thử', 'a0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Lớp khác', 'a0000000-0000-0000-0000-000000000001');
insert into public.students (id, coach_id, full_name, phone, nz_user_id) values
  ('e0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Học viên Một', '0900000001', '99999999-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Học viên Hai', '0900000002', null);
insert into public.enrollments (coach_id, class_id, student_id, sessions_total, price) values
  ('c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 10, 3000000),
  ('c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000002', 8, 2000000);
insert into public.class_sessions (id, coach_id, class_id, kind, seq, starts_at, ends_at, status, teacher_id) values
  ('f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 1, now() - interval '3 days', now() - interval '3 days' + interval '90 minutes', 'da-day', 'a0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 2, now() + interval '2 days', now() + interval '2 days' + interval '90 minutes', 'du-kien', 'a0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 3, now() + interval '5 hours', now() + interval '6 hours', 'du-kien', 'a0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-000000000004', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000002', 'day', 1, now() + interval '2 days', now() + interval '2 days' + interval '90 minutes', 'du-kien', 'a0000000-0000-0000-0000-000000000001');
insert into public.attendance (coach_id, session_id, student_id, status) values
  ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'co-mat');
insert into public.session_feedback (coach_id, session_id, student_id, scores, comment, shared) values
  ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', '{"dink": 4}', 'Dink tốt', true);
insert into public.videos (coach_id, title, youtube_id, visibility) values
  ('c0000000-0000-0000-0000-000000000001', 'Bài riêng học viên', 'abcdefghijk', 'students'),
  ('c0000000-0000-0000-0000-000000000001', 'Bài công khai', 'abcdefghij2', 'public');

-- 1) Học viên đăng nhập qua NexusZone chỉ thấy dữ liệu của mình; không có SĐT, học phí.
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000009';
set local request.jwt.claims = '{"sub": "a0000000-0000-0000-0000-000000000009", "app_metadata": {"nz_user_id": "99999999-0000-0000-0000-000000000001"}}';
do $$
declare p jsonb := public.my_portal();
begin
  assert jsonb_array_length(p) = 1, 'một trung tâm';
  assert p -> 0 -> 'student' ->> 'full_name' = 'Học viên Một', 'đúng học viên';
  assert (p -> 0 -> 'packages' -> 0 ->> 'used')::int = 1, 'đã dùng 1 buổi';
  assert jsonb_array_length(p -> 0 -> 'sessions') = 3, 'chỉ 3 buổi của lớp mình';
  assert jsonb_array_length(p -> 0 -> 'feedback') = 1, 'một nhận xét';
  assert jsonb_array_length(p -> 0 -> 'videos') = 1, 'chỉ video dành cho học viên';
  assert p::text not like '%0900000001%' and p::text not like '%3000000%', 'không có SĐT, học phí';
  -- Không đọc thẳng bảng học viên.
  assert (select count(*) from public.students) = 0, 'RLS chặn bảng học viên';
end $$;

-- 2) Báo nghỉ: đúng hạn được, quá hạn bị chặn, buổi lớp khác bị chặn; huỷ báo nghỉ.
select public.report_absence('f0000000-0000-0000-0000-000000000002', 'Bận việc');
do $$
begin
  -- Quá hạn 12 giờ: vẫn ghi nhưng là báo muộn (tính như vắng).
  perform public.report_absence('f0000000-0000-0000-0000-000000000003', 'Kẹt xe');
  begin
    perform public.report_absence('f0000000-0000-0000-0000-000000000004');
    assert false, 'buổi lớp khác phải bị chặn';
  exception when raise_exception then
    assert sqlerrm = 'session_not_found', 'lỗi session_not_found';
  end;
  begin
    perform public.report_absence('f0000000-0000-0000-0000-000000000001');
    assert false, 'buổi đã qua phải bị chặn';
  exception when raise_exception then
    assert sqlerrm = 'too_late', 'buổi đã bắt đầu: too_late';
  end;
end $$;
reset role;
do $$ begin
  assert (select status from public.attendance where session_id = 'f0000000-0000-0000-0000-000000000002') = 'bao-nghi', 'đã ghi báo nghỉ';
  assert (select by_student and note = 'Bận việc' from public.attendance where session_id = 'f0000000-0000-0000-0000-000000000002'), 'ghi chú + học viên tự báo';
  assert (select status = 'vang' and late and by_student from public.attendance where session_id = 'f0000000-0000-0000-0000-000000000003'), 'báo muộn = vắng, đánh dấu late';
end $$;
set local role authenticated;
select public.cancel_absence('f0000000-0000-0000-0000-000000000002');
reset role;
do $$ begin
  assert not exists (select 1 from public.attendance where session_id = 'f0000000-0000-0000-0000-000000000002'), 'đã huỷ báo nghỉ';
end $$;

-- 3) Tài khoản không đăng nhập qua NexusZone (không có nz_user_id) không thấy gì, không báo nghỉ được.
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000008';
set local request.jwt.claims = '{"sub": "a0000000-0000-0000-0000-000000000008", "app_metadata": {"nz_user_id": "khong-phai-uuid"}}';
do $$ begin
  assert public.my_portal() = '[]'::jsonb, 'không có dữ liệu';
  begin
    perform public.report_absence('f0000000-0000-0000-0000-000000000002');
    assert false, 'phải bị chặn';
  exception when raise_exception then
    assert sqlerrm = 'not_linked', 'lỗi not_linked';
  end;
end $$;

-- 4) Học viên tự nhập mã liên kết trên web Academy.
reset role;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
create temp table t_code (code text) on commit drop;
grant all on t_code to authenticated;
set local role authenticated;
insert into t_code select public.create_nz_link_code('e0000000-0000-0000-0000-000000000002');
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000008';
set local request.jwt.claims = '{"sub": "a0000000-0000-0000-0000-000000000008", "app_metadata": {"nz_user_id": "99999999-0000-0000-0000-000000000002"}}';
do $$
declare r record;
begin
  select * into r from public.redeem_my_link((select code from t_code));
  assert r.student_name = 'Học viên Hai', 'gắn đúng học viên';
  assert public.my_portal() -> 0 -> 'student' ->> 'full_name' = 'Học viên Hai', 'thấy hồ sơ vừa gắn';
end $$;

rollback;
