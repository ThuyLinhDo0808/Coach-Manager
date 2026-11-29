-- Kiểm tra email thông báo (20261204000000_email_notify.sql). Postgres thử không có pg_net / Vault:
-- giả lập net.http_post (ghi lại lời gọi) và vault.decrypted_secrets trong giao dịch, huỷ ở cuối.
begin;

alter table auth.users add column if not exists raw_app_meta_data jsonb not null default '{}';
create schema if not exists net;
create table net.calls (url text, body jsonb, headers jsonb);
create function net.http_post(url text, body jsonb, headers jsonb) returns bigint language sql as $$ insert into net.calls values (url, body, headers) returning 1::bigint $$;
create schema if not exists vault;
create table vault.decrypted_secrets (name text, decrypted_secret text);

insert into auth.users (id, email, raw_app_meta_data) values
  ('a0000000-0000-0000-0000-000000000001', 'chu@test.local', '{}'),
  ('a0000000-0000-0000-0000-000000000002', 'coach@test.local', '{}'),
  ('a0000000-0000-0000-0000-000000000003', 'sale@test.local', '{}'),
  ('a0000000-0000-0000-0000-000000000009', 'hocvien@test.local', '{"nz_user_id": "99999999-0000-0000-0000-000000000001"}');
insert into public.coaches (id, slug, display_name, accepting_students) values ('c0000000-0000-0000-0000-000000000001', 'thu-mail', 'Trung tâm thử', true);
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu}', 'Trung'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'coach', '{coach}', 'Coach'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'sale', '{sale}', 'Sale');

-- 1) Chưa đặt khoá Resend: không gọi API, ghi nhật ký "chua-cau-hinh" cho sale.
insert into public.leads (id, coach_id, full_name, phone, origin) values ('10000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Khách <A>', '0900000001', 'form');
do $$ begin
  assert (select count(*) from net.calls) = 0, 'không gọi API khi chưa có khoá';
  assert (select status from public.notify_log where kind = 'lead_new' and to_email = 'sale@test.local') = 'chua-cau-hinh', 'nhật ký chua-cau-hinh';
  assert not exists (select 1 from public.notify_log where kind = 'lead_new' and to_email = 'chu@test.local'), 'có sale thì không gửi Team Leader';
end $$;

-- 2) Có khoá: gửi qua Resend, tên được thoát HTML, không gửi trùng.
insert into vault.decrypted_secrets values ('resend_api_key', 're_test'), ('academy_site_url', 'https://coach.example.vn/');
insert into public.leads (id, coach_id, full_name, phone, origin) values ('10000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Khách <B>', '0900000002', 'form');
do $$ begin
  assert (select count(*) from net.calls) = 1, 'gọi API một lần';
  assert (select headers ->> 'Authorization' from net.calls) = 'Bearer re_test', 'gửi kèm khoá';
  assert (select body -> 'to' ->> 0 from net.calls) = 'sale@test.local', 'gửi sale';
  assert (select body ->> 'html' from net.calls) like '%Khách &lt;B&gt;%', 'thoát HTML';
  assert (select body ->> 'html' from net.calls) like '%https://coach.example.vn/quan-ly/nhu-cau?id=10000000-0000-0000-0000-000000000002%', 'link đúng web';
end $$;
select public.send_email('c0000000-0000-0000-0000-000000000001', 'lead_new', '10000000-0000-0000-0000-000000000002', 'SALE@test.local', 'x', 'y');
do $$ begin
  assert (select count(*) from net.calls) = 1, 'không gửi trùng';
end $$;

-- 3) Tắt kênh Email của sự kiện thì không gửi.
update public.coaches set settings = '{"notify": {"events": {"lead_new": {"bell": true, "email": false, "zalo": false}}}}' where id = 'c0000000-0000-0000-0000-000000000001';
insert into public.leads (coach_id, full_name, phone, origin) values ('c0000000-0000-0000-0000-000000000001', 'Khách C', '0900000003', 'form');
do $$ begin
  assert (select count(*) from net.calls) = 1, 'tắt email thì không gửi';
end $$;

-- 4) Học viên báo nghỉ → người dạy; nhắc lịch ngày mai → học viên đã liên kết NexusZone.
insert into public.classes (id, coach_id, title, main_coach_id) values ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Lớp thử', 'a0000000-0000-0000-0000-000000000002');
insert into public.students (id, coach_id, full_name, nz_user_id, status) values ('e0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Học viên Một', '99999999-0000-0000-0000-000000000001', 'dang-hoc');
insert into public.enrollments (coach_id, class_id, student_id, sessions_total, price) values ('c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 10, 3000000);
insert into public.class_sessions (id, coach_id, class_id, kind, seq, starts_at, ends_at, status, teacher_id) values
  ('f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 1,
   (((now() at time zone 'Asia/Ho_Chi_Minh')::date + 1) + time '18:00') at time zone 'Asia/Ho_Chi_Minh',
   (((now() at time zone 'Asia/Ho_Chi_Minh')::date + 1) + time '19:30') at time zone 'Asia/Ho_Chi_Minh', 'du-kien', 'a0000000-0000-0000-0000-000000000002'),
  ('f0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 2,
   now() + interval '5 days', now() + interval '5 days' + interval '90 minutes', 'du-kien', 'a0000000-0000-0000-0000-000000000002');
do $$ begin
  assert public.send_session_reminders() = 1, 'một email nhắc lịch';
  assert (select body -> 'to' ->> 0 from net.calls order by ctid desc limit 1) = 'hocvien@test.local', 'gửi học viên';
end $$;
insert into public.attendance (coach_id, session_id, student_id, status, note, by_student) values
  ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000002', 'e0000000-0000-0000-0000-000000000001', 'bao-nghi', 'Ốm', true);
do $$ begin
  assert (select body -> 'to' ->> 0 from net.calls order by ctid desc limit 1) = 'coach@test.local', 'báo nghỉ gửi người dạy';
  assert (select body ->> 'html' from net.calls order by ctid desc limit 1) like '%Lý do: Ốm%', 'kèm lý do';
end $$;

rollback;
