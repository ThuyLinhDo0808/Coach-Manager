-- Kiểm tra kết nối NexusZone (20261130000000_nexuszone_link.sql). Cần role service_role (Supabase có sẵn;
-- Postgres thử thì tạo: create role service_role nologin bypassrls). Trong giao dịch, huỷ ở cuối.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'chu@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'sale@test.local');
insert into public.coaches (id, slug, display_name, accepting_students) values ('c0000000-0000-0000-0000-000000000001', 'thu-nz', 'Trung tâm thử', true);
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu,coach}', 'Trung'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'sale', '{sale}', 'Sale A');
insert into public.venues (id, coach_id, name, address) values ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Sân thử', '1 Phố Thử');
insert into public.classes (id, coach_id, title, main_coach_id, venue_id) values
  ('d0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Lớp thử', 'a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001');
insert into public.students (id, coach_id, full_name) values ('e0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Học viên Một');
insert into public.enrollments (coach_id, class_id, student_id, sessions_total, price) values
  ('c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 10, 3000000);
insert into public.class_sessions (id, coach_id, class_id, kind, seq, starts_at, ends_at, status) values
  ('f0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 1, now() - interval '3 days', now() - interval '3 days' + interval '90 minutes', 'da-day'),
  ('f0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'day', 2, now() + interval '2 days', now() + interval '2 days' + interval '90 minutes', 'du-kien');
insert into public.attendance (coach_id, session_id, student_id, status) values
  ('c0000000-0000-0000-0000-000000000001', 'f0000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', 'co-mat');

create temp table t_code (code text) on commit drop;
grant all on t_code to authenticated, service_role;
-- Supabase cấp sẵn quyền bảng cho service_role; Postgres thử thì cấp ở đây để câu kiểm tra đọc được.
grant select on public.students, public.leads to service_role;

-- 1) Sale không tạo được mã; Team Leader tạo được.
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000002';
do $$ begin
  begin
    perform public.create_nz_link_code('e0000000-0000-0000-0000-000000000001');
    assert false, 'sale không tạo được mã';
  exception when insufficient_privilege then null;
  end;
end $$;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
insert into t_code select public.create_nz_link_code('e0000000-0000-0000-0000-000000000001');
do $$ begin
  assert (select code from t_code) ~ '^NZA-[0-9A-F]{4}-[0-9A-F]{4}$', 'mã dạng NZA-XXXX-XXXX';
  -- Người đăng nhập không gọi được hàm dành cho NexusZone.
  begin
    perform public.nz_player_overview('99999999-0000-0000-0000-000000000001');
    assert false, 'authenticated không gọi được hàm NexusZone';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 2) NexusZone (service_role) đổi mã: gắn tài khoản, nhận DUPR.
reset role;
set local role service_role;
do $$
declare r record;
begin
  select * into r from public.nz_redeem_link(lower((select code from t_code)), '99999999-0000-0000-0000-000000000001', 3.75);
  assert r.center_name = 'Trung tâm thử' and r.student_name = 'Học viên Một', 'trả tên trung tâm, học viên';
  assert (select nz_user_id from public.students where id = 'e0000000-0000-0000-0000-000000000001') = '99999999-0000-0000-0000-000000000001', 'đã gắn tài khoản';
  assert (select dupr_current from public.students where id = 'e0000000-0000-0000-0000-000000000001') = 3.75, 'DUPR hiện tại = 3.75';
  begin
    perform public.nz_redeem_link((select code from t_code), '99999999-0000-0000-0000-000000000002', null);
    assert false, 'mã đã dùng';
  exception when raise_exception then null;
  end;
end $$;

-- 3) Tổng quan: gói còn 9 buổi, buổi sắp tới có sân; không có học phí.
do $$
declare j jsonb := public.nz_player_overview('99999999-0000-0000-0000-000000000001');
begin
  assert jsonb_array_length(j) = 1, 'một trung tâm';
  assert (j -> 0 -> 'packages' -> 0 ->> 'used')::int = 1 and (j -> 0 -> 'packages' -> 0 ->> 'sessions_total')::int = 10, 'đã học 1/10';
  assert jsonb_array_length(j -> 0 -> 'sessions') = 1 and j -> 0 -> 'sessions' -> 0 ->> 'venue_name' = 'Sân thử', 'buổi sắp tới kèm sân';
  assert j::text !~ '3000000', 'không lộ học phí';
end $$;

-- 4) DUPR mới, nhu cầu từ Play, huỷ liên kết.
do $$
declare v uuid;
begin
  assert public.nz_set_dupr('99999999-0000-0000-0000-000000000001', 4.1) = 1, 'cập nhật 1 học viên';
  assert public.nz_set_dupr('99999999-0000-0000-0000-000000000001', 12) = 0, 'DUPR vô lý bỏ qua';
  v := public.nz_submit_lead('thu-nz', '{"full_name":"Người chơi Play","phone":"0912345678","dupr":"4.1"}'::jsonb, '99999999-0000-0000-0000-000000000003');
  assert (select origin from public.leads where id = v) = 'nexuszone' and (select source from public.leads where id = v) = 'NexusZone Play', 'nguồn NexusZone Play';
  assert (select count(*) from public.nz_centers() where slug = 'thu-nz') = 1, 'danh sách trung tâm';
  assert public.nz_unlink('99999999-0000-0000-0000-000000000001', null) = 1, 'huỷ liên kết';
  assert jsonb_array_length(public.nz_player_overview('99999999-0000-0000-0000-000000000001')) = 0, 'không còn liên kết';
end $$;

\echo 'nexuszone_link_test: tất cả đều đúng'
rollback;
