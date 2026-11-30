-- Kiểm tra đối soát SePay (20261206000000_sepay.sql). Giả lập Vault trong giao dịch, huỷ ở cuối.
begin;

create schema if not exists vault;
create table vault.decrypted_secrets (name text, decrypted_secret text);

insert into auth.users (id, email) values ('a0000000-0000-0000-0000-000000000001', 'chu@test.local');
insert into public.coaches (id, slug, display_name, accepting_students, settings) values
  ('c0000000-0000-0000-0000-000000000001', 'thu-sepay', 'Trung tâm thử', true, '{"payout": {"account_no": "0123 456 789"}}');
insert into public.coaches (id, slug, display_name, accepting_students, settings) values
  ('c0000000-0000-0000-0000-000000000002', 'thu-va', 'Trung tâm VA', true, '{"payout": {"account_no": "96247NZ8504"}}');
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu}', 'Trung');
insert into public.leads (id, coach_id, full_name, phone, origin) values ('10000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Khách A', '0900000001', 'form');
insert into public.offers (id, coach_id, lead_id, title, list_price, amount, pay_now, memo) values
  ('20000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Lớp thử', 3000000, 3000000, 900000, 'CTM 7K2QX9');

set local role anon;
-- 1) Chưa đặt khoá trong Vault, hoặc sai khoá: từ chối.
do $$ begin
  begin
    perform public.sepay_receive('khoa', '{"id": 1, "transferType": "in", "transferAmount": 900000, "content": "CTM7K2QX9"}');
    assert false, 'chưa đặt khoá phải từ chối';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
insert into vault.decrypted_secrets values ('sepay_api_key', 'khoa-dung');
set local role anon;
do $$ begin
  begin
    perform public.sepay_receive('khoa-sai', '{"id": 1, "transferType": "in", "transferAmount": 900000, "content": "CTM7K2QX9"}');
    assert false, 'sai khoá phải từ chối';
  exception when insufficient_privilege then null;
  end;
  -- 2) Tiền ra / không phải tiền vào: bỏ qua.
  assert public.sepay_receive('khoa-dung', '{"id": 2, "transferType": "out", "transferAmount": 500000}') ->> 'ignored' = 'not_incoming', 'bỏ tiền ra';
  -- 3) Chuyển thiếu (nội dung viết thường, có gạch): khớp mã nhưng thiếu.
  assert public.sepay_receive('khoa-dung', '{"id": 10, "gateway": "MBBank", "accountNumber": "0123456789", "transferType": "in", "transferAmount": 400000, "content": "ctm-7k2qx9 hoc phi", "transactionDate": "2026-11-30 09:00:00"}') ->> 'match' = 'thieu', 'thiếu tiền';
  -- Gửi lại cùng mã giao dịch: không ghi trùng.
  assert (public.sepay_receive('khoa-dung', '{"id": 10, "transferType": "in", "transferAmount": 400000, "content": "CTM7K2QX9"}') ->> 'duplicate')::boolean, 'không trùng';
  -- 4) Chuyển thêm cho đủ: offer sang "đã báo chuyển", ghi số ngân hàng đã nhận.
  assert public.sepay_receive('khoa-dung', '{"id": 11, "transferType": "in", "transferAmount": 500000, "content": "CTM 7K2QX9"}') ->> 'match' = 'khop', 'đủ tiền';
  -- 5) Không có mã offer: lưu, gắn trung tâm theo số tài khoản.
  assert public.sepay_receive('khoa-dung', '{"id": 12, "accountNumber": "0123456789", "transferType": "in", "transferAmount": 200000, "content": "chuyen tien"}') ->> 'match' = 'khong-khop', 'không khớp';
  assert public.sepay_receive('khoa-dung', '{"id": 13, "accountNumber": "8898631905", "subAccount": "96247NZ8504", "transferType": "in", "transferAmount": 2000, "content": "DO THUY LINH chuyen tien"}') ->> 'match' = 'khong-khop', 'VA không có mã offer';
end $$;
reset role;
do $$ begin
  assert (select status = 'da-bao' and bank_amount = 900000 from public.offers where id = '20000000-0000-0000-0000-000000000001'), 'offer đã báo chuyển, ngân hàng nhận 900.000';
  assert (select count(*) from public.bank_transactions) = 4, 'lưu 4 giao dịch';
  assert (select coach_id from public.bank_transactions where sepay_id = 12) = 'c0000000-0000-0000-0000-000000000001', 'gắn trung tâm theo số tài khoản';
  assert (select coach_id from public.bank_transactions where sepay_id = 13) = 'c0000000-0000-0000-0000-000000000002', 'gắn trung tâm theo tài khoản ảo VA';
  assert (select count(*) from public.lead_notes where body like 'Ngân hàng báo đã nhận%') = 2, 'ghi chú vào nhu cầu';
  assert not exists (select 1 from public.enrollments), 'không tự tạo học viên — vẫn chờ xác nhận';
end $$;

-- 6) Học viên bấm "Tôi đã chuyển khoản" sau khi SePay đã khớp: vẫn thành công, nhận thêm ảnh.
create temp table t_tok on commit drop as select token from public.offers where id = '20000000-0000-0000-0000-000000000001';
grant select on t_tok to anon;
set local role anon;
do $$
declare v uuid := (select token from t_tok);
begin
  assert (public.get_offer(v) ->> 'bank_received')::boolean, 'trang thanh toán biết ngân hàng đã nhận';
  assert public.report_offer_paid(v, 'c0000000-0000-0000-0000-000000000001/offer/' || v || '/anh.jpg'), 'bấm sau khi SePay khớp vẫn thành công';
  assert (public.get_offer(v) ->> 'has_proof')::boolean, 'nhận thêm ảnh';
end $$;
reset role;

rollback;
