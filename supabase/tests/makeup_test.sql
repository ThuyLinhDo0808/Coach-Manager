-- Kiểm tra học bù và dời buổi do mưa (20261202000000_makeup_sessions.sql). Trong giao dịch, huỷ ở cuối.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'chu@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'coachb@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'sale@test.local');
insert into public.coaches (id, slug, display_name, settings) values
  ('c0000000-0000-0000-0000-000000000001', 'thu-bu', 'Trung tâm thử', '{"rules": {"makeup_max": 1, "makeup_days": 30, "deduct_mode": "co-mat-hoac-khong-bao"}}');
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu,coach}', 'Trung'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'coach', '{coach}', 'Coach B'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'sale', '{sale}', 'Sale');
insert into public.split_rules (coach_id, effective_from, sale_bp, coach_bp, reserve_bp, ops_bp, dev_bp, shareholders) values
  ('c0000000-0000-0000-0000-000000000001', '2020-01-01', 1000, 5000, 500, 1000, 500, '[{"name": "Cổ đông A", "bp": 2000}]');
insert into public.classes (id, coach_id, title, main_coach_id) values
  ('d0000000-0000-0000-0000-00000000000a', 'c0000000-0000-0000-0000-000000000001', 'Lớp A', 'a0000000-0000-0000-0000-000000000001'),
  ('d0000000-0000-0000-0000-00000000000b', 'c0000000-0000-0000-0000-000000000001', 'Lớp B', 'a0000000-0000-0000-0000-000000000002');
insert into public.students (id, coach_id, full_name) values
  ('e0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Học viên Một');
insert into public.enrollments (id, coach_id, class_id, student_id, sessions_total, price, closer_id) values
  ('ee000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-00000000000a', 'e0000000-0000-0000-0000-000000000001', 10, 3000000, 'a0000000-0000-0000-0000-000000000003');
-- Lớp A: buổi 1 đã qua (học viên báo nghỉ), buổi 2 sắp tới. Lớp B: buổi sắp tới do Coach B dạy.
insert into public.class_sessions (id, coach_id, class_id, kind, seq, starts_at, ends_at, status, teacher_id) values
  ('f0000000-0000-0000-0000-0000000000a1', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-00000000000a', 'day', 1, now() - interval '2 days', now() - interval '2 days' + interval '90 minutes', 'da-day', 'a0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-0000000000a2', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-00000000000a', 'day', 2, now() + interval '5 days', now() + interval '5 days' + interval '90 minutes', 'du-kien', 'a0000000-0000-0000-0000-000000000001'),
  ('f0000000-0000-0000-0000-0000000000b1', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-00000000000b', 'day', 1, now() + interval '1 hour', now() + interval '150 minutes', 'du-kien', 'a0000000-0000-0000-0000-000000000002');
insert into public.attendance (coach_id, session_id, student_id, status) values
  ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-0000000000a1', 'e0000000-0000-0000-0000-000000000001', 'bao-nghi');
grant select on public.makeups, public.split_entries, public.attendance, public.class_sessions to service_role;

-- 1) Sale không xếp học bù được; Team Leader ghép học viên vào buổi lớp B.
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000003';
do $$ begin
  begin
    perform public.add_makeup('ee000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-0000000000b1');
    assert false, 'sale không xếp học bù được';
  exception when insufficient_privilege then null;
  end;
end $$;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
select public.add_makeup('ee000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-0000000000b1', 'f0000000-0000-0000-0000-0000000000a1');
do $$ begin
  -- Không ghép vào buổi của chính lớp mình; hết số buổi bù (tối đa 1).
  begin
    perform public.add_makeup('ee000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-0000000000a2');
    assert false, 'không ghép vào buổi của lớp mình';
  exception when raise_exception then assert sqlerrm = 'already_in', 'lỗi already_in';
  end;
  begin
    perform public.create_makeup_session('ee000000-0000-0000-0000-000000000001', now() + interval '3 days', 60);
    assert false, 'hết số buổi bù';
  exception when raise_exception then assert sqlerrm = 'makeup_limit', 'lỗi makeup_limit';
  end;
end $$;

-- 2) Coach B thấy học viên học bù trong danh sách buổi, điểm danh → trừ vào gói lớp A, Coach B nhận phần dạy.
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000002';
do $$
declare r record;
begin
  select * into r from public.session_roster('f0000000-0000-0000-0000-0000000000b1');
  assert r.full_name = 'Học viên Một' and r.makeup and r.sessions_total = 10, 'có học viên học bù trong buổi lớp B';
end $$;
insert into public.attendance (coach_id, session_id, student_id, status, marked_by) values
  ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-0000000000b1', 'e0000000-0000-0000-0000-000000000001', 'co-mat', 'a0000000-0000-0000-0000-000000000002');
reset role;
do $$ begin
  assert (select enrollment_id from public.attendance where session_id = 'f0000000-0000-0000-0000-0000000000b1') = 'ee000000-0000-0000-0000-000000000001', 'điểm danh gắn đăng ký gốc';
  assert public.enrollment_used('ee000000-0000-0000-0000-000000000001') = 1, 'trừ 1 buổi vào gói lớp A';
  assert (select amount from public.split_entries where session_id = 'f0000000-0000-0000-0000-0000000000b1' and party_kind = 'coach') = 150000, 'coach B nhận 50% của 300.000';
  assert (select party_user_id from public.split_entries where session_id = 'f0000000-0000-0000-0000-0000000000b1' and party_kind = 'coach') = 'a0000000-0000-0000-0000-000000000002', 'phần dạy cho người dạy buổi bù';
  assert (select party_user_id from public.split_entries where session_id = 'f0000000-0000-0000-0000-0000000000b1' and party_kind = 'sale') = 'a0000000-0000-0000-0000-000000000003', 'sale là người chốt gói gốc';
end $$;

-- 3) Buổi bù riêng: tăng giới hạn rồi tạo; bỏ lượt bù chưa điểm danh thì buổi bù riêng bị xoá.
update public.coaches set settings = '{"rules": {"makeup_max": 3, "makeup_days": 30}}' where id = 'c0000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
create temp table t_s (id uuid) on commit drop;
grant all on t_s to authenticated;
insert into t_s select public.create_makeup_session('ee000000-0000-0000-0000-000000000001', now() + interval '3 days', 60, 'a0000000-0000-0000-0000-000000000002');
reset role;
do $$ begin
  assert (select kind = 'bu' and class_id is null and title = 'Học bù · Lớp A' from public.class_sessions where id = (select id from t_s)), 'buổi bù riêng';
end $$;
set local role authenticated;
select public.remove_makeup((select id from public.makeups where session_id = (select id from t_s)));
reset role;
do $$ begin
  assert not exists (select 1 from public.class_sessions where id = (select id from t_s)), 'buổi bù riêng không còn ai thì xoá';
end $$;

-- 4) Quá hạn học bù: buổi bù sau buổi cuối của lớp + 30 ngày.
set local role authenticated;
do $$ begin
  begin
    perform public.create_makeup_session('ee000000-0000-0000-0000-000000000001', now() + interval '60 days', 60);
    assert false, 'quá hạn học bù';
  exception when raise_exception then assert sqlerrm = 'too_late', 'lỗi too_late';
  end;
end $$;

-- 5) Dời buổi do mưa: buổi 2 lớp A huỷ, thêm buổi cùng giờ tuần sau (lớp chưa có buổi hôm đó).
create temp table t_r (id uuid) on commit drop;
grant all on t_r to authenticated;
insert into t_r select public.rain_reschedule('f0000000-0000-0000-0000-0000000000a2', 'Mưa to');
reset role;
do $$ begin
  assert (select status = 'huy' and cancel_reason = 'Mưa to' from public.class_sessions where id = 'f0000000-0000-0000-0000-0000000000a2'), 'buổi cũ huỷ, có lý do';
  assert (select starts_at = (select starts_at + interval '7 days' from public.class_sessions where id = 'f0000000-0000-0000-0000-0000000000a2')
            and seq = 3 and teacher_id = 'a0000000-0000-0000-0000-000000000001' and replaces_session_id = 'f0000000-0000-0000-0000-0000000000a2'
          from public.class_sessions where id = (select id from t_r)), 'buổi thay cùng giờ tuần sau, buổi số 3';
end $$;

rollback;
