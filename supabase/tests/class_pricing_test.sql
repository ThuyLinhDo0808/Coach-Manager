-- Buổi tặng (class_sessions.is_free) không đem chia tiền; đổi lại buổi thường thì chia.
-- Chạy trên Postgres thử (không chạy trên dữ liệu thật): psql -v ON_ERROR_STOP=1 -f supabase/tests/split_engine_test.sql
-- Cần đã chạy các migration. Mọi thứ nằm trong một giao dịch và được huỷ ở cuối.
begin;

-- Coach thử + 2 người: owner (dạy chính, chốt 2 học viên), sale (chốt 2 học viên), coach phụ (dạy thay).
insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'chu@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'sale@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'coach2@test.local');
insert into public.coaches (id, slug, display_name) values ('c0000000-0000-0000-0000-000000000001', 'thu-chia-tien', 'Thử chia tiền');
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu,coach}', 'Trung'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'sale', '{sale}', 'Sale A'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'coach', '{coach}', 'Coach B');
-- Tỉ lệ mặc định (migration chỉ tạo cho coach đã có lúc chạy).
insert into public.split_rules (coach_id, effective_from, sale_bp, coach_bp, reserve_bp, ops_bp, dev_bp, shareholders)
values ('c0000000-0000-0000-0000-000000000001', '2026-01-01', 1000, 5000, 500, 1000, 500,
  '[{"user_id":"a0000000-0000-0000-0000-000000000001","name":"Trung","bp":1000},{"user_id":null,"name":"Linh","bp":1000}]');

insert into public.classes (id, coach_id, title, main_coach_id) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Lớp thử', 'a0000000-0000-0000-0000-000000000001');
insert into public.students (id, coach_id, full_name)
select ('e0000000-0000-0000-0000-00000000000' || i)::uuid, 'c0000000-0000-0000-0000-000000000001', 'Học viên ' || i
from generate_series(1, 4) i;
-- Gói 10 buổi 3.000.000 → 300.000 / buổi / học viên. HV1, HV2 do Trung chốt; HV3, HV4 do Sale A chốt.
insert into public.enrollments (coach_id, class_id, student_id, sessions_total, price, closer_id)
select 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', ('e0000000-0000-0000-0000-00000000000' || i)::uuid, 10, 3000000,
  case when i <= 2 then 'a0000000-0000-0000-0000-000000000001' else 'a0000000-0000-0000-0000-000000000002' end::uuid
from generate_series(1, 4) i;

-- Một buổi đã qua trong tháng 10/2026.
insert into public.class_sessions (id, coach_id, class_id, kind, seq, starts_at, ends_at)
values ('f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 1,
  '2026-10-05 18:00+07', '2026-10-05 19:30+07');

create temp view tong as
  select party_kind, coalesce(party_name, '') as party_name, sum(amount)::int as amount
  from public.split_entries where session_id = 'f0000000-0000-0000-0000-000000000001'
  group by 1, 2;

-- 1) Chưa điểm danh: chưa có bút toán.
do $$ begin
  assert (select count(*) from public.split_entries where session_id = 'f0000000-0000-0000-0000-000000000001') = 0, 'chưa điểm danh thì chưa chia';
end $$;

-- 2) Điểm danh 4 học viên có mặt → 1.200.000 chia đúng ví dụ.
insert into public.attendance (coach_id, session_id, student_id, status)
select 'c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', ('e0000000-0000-0000-0000-00000000000' || i)::uuid, 'co-mat'
from generate_series(1, 4) i;
do $$ begin
  assert (select sum(amount) from tong) = 1200000, 'buổi thường chia 1.200.000';
end $$;

-- 3) Đánh dấu buổi tặng: bút toán bị xoá.
update public.class_sessions set is_free = true where id = 'f0000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from public.split_entries where session_id = 'f0000000-0000-0000-0000-000000000001') = 0, 'buổi tặng không chia';
end $$;

-- 4) Bỏ đánh dấu: chia lại đủ 1.200.000.
update public.class_sessions set is_free = false where id = 'f0000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select sum(amount) from tong) = 1200000, 'buổi thường chia lại đủ';
end $$;

rollback;
