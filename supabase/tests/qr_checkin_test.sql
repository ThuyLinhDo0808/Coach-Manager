-- Kiểm tra điểm danh QR (20261208000000_qr_checkin.sql). Trong giao dịch, huỷ ở cuối.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'chu@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'coach@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'sale@test.local'),
  ('a0000000-0000-0000-0000-000000000009', 'hocvien@test.local');
insert into public.coaches (id, slug, display_name, accepting_students) values ('c0000000-0000-0000-0000-000000000001', 'thu-qr', 'Trung tâm thử', true);
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu}', 'Trung'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'coach', '{coach}', 'Coach'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'sale', '{sale}', 'Sale');
insert into public.classes (id, coach_id, title, main_coach_id) values ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Lớp thử', 'a0000000-0000-0000-0000-000000000002');
insert into public.students (id, coach_id, full_name, nz_user_id) values
  ('e0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Học viên Một', '99999999-0000-0000-0000-000000000001');
insert into public.enrollments (coach_id, class_id, student_id, sessions_total, price) values
  ('c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 10, 3000000);
insert into public.class_sessions (id, coach_id, class_id, kind, seq, starts_at, ends_at, status, teacher_id) values
  ('f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 1, now() - interval '10 minutes', now() + interval '80 minutes', 'du-kien', 'a0000000-0000-0000-0000-000000000002'),
  ('f0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 2, now() + interval '3 days', now() + interval '3 days 90 minutes', 'du-kien', 'a0000000-0000-0000-0000-000000000002');
-- Học viên đã báo nghỉ buổi 1 nhưng vẫn đến.
insert into public.attendance (coach_id, session_id, student_id, status, by_student, note) values
  ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'bao-nghi', true, 'Tưởng bận');
create temp table t_code (session_id uuid, code text) on commit drop;
grant all on t_code to authenticated;

set local role authenticated;
-- 1) Sale không lấy được mã; coach dạy buổi lấy được, gọi lại vẫn mã cũ, đổi mã thì khác.
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000003';
do $$ begin
  begin
    perform public.session_checkin_code('f0000000-0000-0000-0000-000000000001');
    assert false, 'sale không lấy được mã';
  exception when insufficient_privilege then null;
  end;
end $$;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000002';
do $$
declare c1 text; c2 text; c3 text;
begin
  c1 := public.session_checkin_code('f0000000-0000-0000-0000-000000000001');
  c2 := public.session_checkin_code('f0000000-0000-0000-0000-000000000001');
  c3 := public.session_checkin_code('f0000000-0000-0000-0000-000000000001', true);
  assert c1 ~ '^[A-Z0-9]{8}$' and c1 = c2 and c3 <> c1, 'mã ổn định, đổi được';
  insert into t_code values ('f0000000-0000-0000-0000-000000000001', c3);
  insert into t_code values ('f0000000-0000-0000-0000-000000000002', public.session_checkin_code('f0000000-0000-0000-0000-000000000002'));
end $$;

-- 2) Học viên (đăng nhập NexusZone): sai mã bị chặn; đúng mã → có mặt, ghi giờ, bỏ báo nghỉ; quét lại → already.
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000009';
set local request.jwt.claims = '{"sub": "a0000000-0000-0000-0000-000000000009", "app_metadata": {"nz_user_id": "99999999-0000-0000-0000-000000000001"}}';
do $$ begin
  begin
    perform public.student_checkin('f0000000-0000-0000-0000-000000000001', 'SAIMA123');
    assert false, 'sai mã';
  exception when raise_exception then assert sqlerrm = 'bad_code', 'lỗi bad_code';
  end;
  begin
    perform public.student_checkin('f0000000-0000-0000-0000-000000000002', (select code from t_code where session_id = 'f0000000-0000-0000-0000-000000000002'));
    assert false, 'buổi 3 ngày nữa chưa mở';
  exception when raise_exception then assert sqlerrm = 'not_open', 'lỗi not_open';
  end;
  assert public.student_checkin('f0000000-0000-0000-0000-000000000001', lower((select code from t_code where session_id = 'f0000000-0000-0000-0000-000000000001'))) = 'ok', 'điểm danh được (không phân biệt hoa thường)';
  assert public.student_checkin('f0000000-0000-0000-0000-000000000001', (select code from t_code where session_id = 'f0000000-0000-0000-0000-000000000001')) = 'already', 'quét lại';
end $$;
reset role;
do $$ begin
  assert (select status = 'co-mat' and checked_in_at is not null and not by_student and note is null
          from public.attendance where session_id = 'f0000000-0000-0000-0000-000000000001'), 'có mặt, ghi giờ, bỏ báo nghỉ';
end $$;

-- 3) Tài khoản chưa liên kết học viên: chặn.
set local role authenticated;
set local request.jwt.claims = '{"sub": "a0000000-0000-0000-0000-000000000009", "app_metadata": {}}';
do $$ begin
  begin
    perform public.student_checkin('f0000000-0000-0000-0000-000000000001', 'X');
    assert false, 'chưa liên kết';
  exception when raise_exception then assert sqlerrm = 'not_linked', 'lỗi not_linked';
  end;
end $$;

rollback;
