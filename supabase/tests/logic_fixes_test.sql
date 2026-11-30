-- Kiểm tra đợt sửa logic (20261203000000_logic_fixes.sql). Trong giao dịch, huỷ ở cuối.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'chu@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'quanly@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'sale1@test.local'),
  ('a0000000-0000-0000-0000-000000000004', 'sale2@test.local');
insert into public.coaches (id, slug, display_name, accepting_students, settings) values
  ('c0000000-0000-0000-0000-000000000001', 'thu-lg', 'Trung tâm thử', true,
   '{"collect": {"require_proof": true}, "rules": {"trial_fee": 200000, "trial_deduct": true, "refund_after_sessions": 2, "refund_pct": 70}, "lead_assign": {"mode": "xoay-vong"}}');
insert into public.coach_members (coach_id, user_id, role, roles, display_name, created_at) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu,coach}', 'Trung', now() - interval '5 days'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'sale', '{quan-ly}', 'Quản lý', now() - interval '4 days'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'sale', '{sale}', 'Sale 1', now() - interval '3 days'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 'sale', '{sale}', 'Sale 2', now() - interval '2 days');
insert into public.classes (id, coach_id, title, main_coach_id) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Lớp thử', 'a0000000-0000-0000-0000-000000000001');

-- 1) Chia nhu cầu xoay vòng: sale 1 rồi sale 2 rồi lại sale 1.
insert into public.leads (id, coach_id, full_name, phone, origin) values ('10000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Khách A', '0900000001', 'form');
insert into public.leads (id, coach_id, full_name, phone, origin, created_at) values ('10000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Khách B', '0900000002', 'form', now() + interval '1 second');
insert into public.leads (id, coach_id, full_name, phone, origin, created_at) values ('10000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000001', 'Khách C', '0900000003', 'form', now() + interval '2 seconds');
do $$ begin
  assert (select assigned_to from public.leads where id = '10000000-0000-0000-0000-000000000001') = 'a0000000-0000-0000-0000-000000000003', 'khách A → sale 1';
  assert (select assigned_to from public.leads where id = '10000000-0000-0000-0000-000000000002') = 'a0000000-0000-0000-0000-000000000004', 'khách B → sale 2';
  assert (select assigned_to from public.leads where id = '10000000-0000-0000-0000-000000000003') = 'a0000000-0000-0000-0000-000000000003', 'khách C → sale 1';
end $$;

-- 2) Phí học thử: sale ghi thu ở buổi học thử; không ghi hai lần; phần đã thu được trừ khi tạo offer.
insert into public.class_sessions (id, coach_id, kind, lead_id, title, starts_at, ends_at, status) values
  ('f0000000-0000-0000-0000-0000000000e1', 'c0000000-0000-0000-0000-000000000001', 'hoc-thu', '10000000-0000-0000-0000-000000000001', 'Khách A',
   now() - interval '1 day', now() - interval '1 day' + interval '60 minutes', 'da-day');
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000003';
do $$ begin
  assert public.record_trial_fee('f0000000-0000-0000-0000-0000000000e1') = 200000, 'ghi 200.000';
  begin
    perform public.record_trial_fee('f0000000-0000-0000-0000-0000000000e1');
    assert false, 'không ghi hai lần';
  exception when raise_exception then assert sqlerrm = 'already_paid', 'lỗi already_paid';
  end;
  assert public.trial_fee_credit('10000000-0000-0000-0000-000000000001') = 200000, 'còn 200.000 để trừ';
end $$;
insert into public.offers (id, coach_id, lead_id, class_id, title, list_price, amount, pay_now, memo, trial_deduction, closer_id) values
  ('20000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001',
   'Lớp thử', 3000000, 2800000, 2800000, 'CTM TEST', 200000, 'a0000000-0000-0000-0000-000000000003');
do $$ begin
  assert public.trial_fee_credit('10000000-0000-0000-0000-000000000001') = 0, 'đã trừ vào offer';
end $$;

-- 3) Học viên báo đã chuyển: bắt buộc ảnh; ảnh phải nằm đúng thư mục của offer.
reset role;
create temp table t_tok on commit drop as select token from public.offers where id = '20000000-0000-0000-0000-000000000001';
grant select on t_tok to anon;
set local role anon;
do $$
declare v_token uuid;
begin
  v_token := (select token from t_tok);
  begin
    perform public.report_offer_paid(v_token);
    assert false, 'thiếu ảnh phải bị chặn';
  exception when raise_exception then assert sqlerrm = 'proof_required', 'lỗi proof_required';
  end;
  begin
    perform public.report_offer_paid(v_token, 'c0000000-0000-0000-0000-000000000001/offer/khac/anh.jpg');
    assert false, 'ảnh sai thư mục phải bị chặn';
  exception when raise_exception then assert sqlerrm = 'bad_proof', 'lỗi bad_proof';
  end;
  assert public.offer_upload_ok('c0000000-0000-0000-0000-000000000001', v_token::text), 'được tải ảnh';
  assert public.report_offer_paid(v_token, 'c0000000-0000-0000-0000-000000000001/offer/' || v_token || '/anh.jpg'), 'báo đã chuyển kèm ảnh';
  assert (public.get_offer(v_token) ->> 'has_proof')::boolean, 'offer có ảnh';
end $$;
reset role;

-- 4) Quản lý đào tạo xác nhận được offer (trước đây chỉ Team Leader); sale thì không.
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000003';
do $$ begin
  begin
    perform public.confirm_offer('20000000-0000-0000-0000-000000000001');
    assert false, 'sale không xác nhận được';
  exception when insufficient_privilege then null;
  end;
end $$;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000002';
select public.confirm_offer('20000000-0000-0000-0000-000000000001');
reset role;
do $$ begin
  assert (select status from public.offers where id = '20000000-0000-0000-0000-000000000001') = 'da-xac-nhan', 'đã xác nhận';
  assert exists (select 1 from public.enrollments where class_id = 'd0000000-0000-0000-0000-000000000001'), 'có đăng ký lớp';
  assert (select sum(amount) from public.ledger where kind = 'thu') = 3000000, 'sổ thu: 200.000 học thử + 2.800.000 học phí';
end $$;

-- 5) Hoàn phí: học viên mới học 1 buổi (≤ 2) → hoàn 70% học phí 9 buổi còn lại, đăng ký chuyển sang nghỉ.
update public.enrollments set sessions_total = 10, price = 2800000 where class_id = 'd0000000-0000-0000-0000-000000000001';
insert into public.class_sessions (id, coach_id, class_id, kind, seq, starts_at, ends_at, status) values
  ('f0000000-0000-0000-0000-0000000000a1', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 1, now() - interval '2 hours', now() - interval '1 hour', 'da-day');
insert into public.attendance (coach_id, session_id, student_id, status)
  select 'c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-0000000000a1', student_id, 'co-mat' from public.enrollments where class_id = 'd0000000-0000-0000-0000-000000000001';
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
do $$
declare q record; e uuid;
begin
  e := (select id from public.enrollments where class_id = 'd0000000-0000-0000-0000-000000000001');
  select * into q from public.refund_quote(e);
  -- 2.800.000 × 9/10 × 70% = 1.764.000; đã đóng 2.800.000 − 1 buổi × 280.000 = 2.520.000 ≥ 1.764.000
  assert q.allowed and q.used = 1 and q.amount = 1764000, format('báo giá hoàn %s', q.amount);
  assert public.refund_enrollment(e, 'Không hợp lịch') = 1764000, 'hoàn 1.764.000';
end $$;
reset role;
do $$ begin
  assert (select status from public.enrollments where class_id = 'd0000000-0000-0000-0000-000000000001') = 'nghi', 'đăng ký nghỉ';
  assert (select amount from public.ledger where category = 'hoan-tien') = 1764000, 'sổ chi hoàn tiền';
end $$;

rollback;
