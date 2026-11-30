-- Kiểm tra email cảnh báo (20261205000000_email_alerts.sql). Giả lập net.http_post và Vault như email_notify_test.sql.
begin;

alter table auth.users add column if not exists raw_app_meta_data jsonb not null default '{}';
create schema if not exists net;
create table net.calls (url text, body jsonb, headers jsonb);
create function net.http_post(url text, body jsonb, headers jsonb) returns bigint language sql as $$ insert into net.calls values (url, body, headers) returning 1::bigint $$;
create schema if not exists vault;
create table vault.decrypted_secrets (name text, decrypted_secret text);
insert into vault.decrypted_secrets values ('resend_api_key', 're_test');

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'chu@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'coach@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'sale@test.local'),
  ('a0000000-0000-0000-0000-000000000004', 'quanly@test.local');
-- Bật email cho cả 4 cảnh báo buổi sáng (mặc định tắt).
insert into public.coaches (id, slug, display_name, accepting_students, settings) values ('c0000000-0000-0000-0000-000000000001', 'thu-alert', 'Trung tâm thử', true,
  '{"notify": {"events": {"lead_overdue": {"email": true}, "attendance_missing": {"email": true}, "package_low": {"email": true}, "birthday": {"email": true}}}}');
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu}', 'Trung'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'coach', '{coach}', 'Coach'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'sale', '{sale}', 'Sale'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000004', 'sale', '{quan-ly}', 'Quản lý');

-- Đánh giá mới → Team Leader (bật sẵn).
insert into public.reviews (coach_id, author_name, rating, body) values ('c0000000-0000-0000-0000-000000000001', 'Chị <Lan>', 5, 'Dạy rất kỹ');
do $$ begin
  assert (select body -> 'to' ->> 0 from net.calls) = 'chu@test.local', 'đánh giá mới gửi Team Leader';
  assert (select body ->> 'subject' from net.calls) = 'Đánh giá mới 5★ từ Chị <Lan>', 'tiêu đề';
  assert (select body ->> 'html' from net.calls) like '%Chị &lt;Lan&gt;%', 'thoát HTML';
end $$;
truncate net.calls;

-- Dữ liệu cho cảnh báo sáng.
insert into public.leads (id, coach_id, full_name, phone, origin, assigned_to, created_at) values
  ('10000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Khách cũ', '0900000001', 'form', 'a0000000-0000-0000-0000-000000000003', now() - interval '30 hours'),
  ('10000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Khách mới', '0900000002', 'form', 'a0000000-0000-0000-0000-000000000003', now() - interval '2 hours');
insert into public.classes (id, coach_id, title, main_coach_id) values ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Lớp thử', 'a0000000-0000-0000-0000-000000000002');
insert into public.students (id, coach_id, full_name, birth_date, status) values
  ('e0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Học viên Một', ((now() at time zone 'Asia/Ho_Chi_Minh')::date + 2) - interval '20 years', 'dang-hoc');
insert into public.enrollments (id, coach_id, class_id, student_id, sessions_total, price, closer_id) values
  ('ee000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 2, 600000, 'a0000000-0000-0000-0000-000000000003');
insert into public.class_sessions (id, coach_id, class_id, kind, seq, starts_at, ends_at, status, teacher_id) values
  ('f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 1, now() - interval '1 day', now() - interval '1 day' + interval '90 minutes', 'du-kien', 'a0000000-0000-0000-0000-000000000002');

select public.send_morning_alerts();
do $$ begin
  assert exists (select 1 from net.calls where body ->> 'subject' = '1 nhu cầu quá 24 giờ chưa gọi' and body -> 'to' ->> 0 = 'sale@test.local'), 'quá hạn → sale phụ trách';
  assert (select body ->> 'html' from net.calls where body ->> 'subject' like '%quá 24 giờ%') not like '%Khách mới%', 'nhu cầu mới chưa quá hạn';
  assert exists (select 1 from net.calls where body ->> 'subject' = '1 buổi chưa điểm danh' and body -> 'to' ->> 0 = 'coach@test.local'), 'chưa điểm danh → người dạy';
  assert exists (select 1 from net.calls where body ->> 'subject' = '1 gói sắp hết buổi' and body -> 'to' ->> 0 = 'sale@test.local'), 'gói sắp hết → người chốt';
  assert exists (select 1 from net.calls where body ->> 'subject' = '1 học viên sắp sinh nhật' and body -> 'to' ->> 0 = 'quanly@test.local'), 'sinh nhật → quản lý';
  assert exists (select 1 from net.calls where body ->> 'subject' = '1 học viên sắp sinh nhật' and body -> 'to' ->> 0 = 'coach@test.local'), 'sinh nhật → coach chính';
end $$;

-- Chạy lại cùng ngày không gửi trùng; gói đổi số buổi còn lại thì báo lại.
truncate net.calls;
select public.send_morning_alerts();
do $$ begin
  assert (select count(*) from net.calls) = 0, 'không gửi trùng trong ngày';
end $$;
insert into public.attendance (coach_id, session_id, student_id, status) values
  ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'co-mat');
select public.send_morning_alerts();
do $$ begin
  assert (select count(*) from net.calls) = 1 and (select body ->> 'html' from net.calls) like '%còn 1 buổi%', 'gói còn 1 buổi: báo lại';
end $$;

rollback;
