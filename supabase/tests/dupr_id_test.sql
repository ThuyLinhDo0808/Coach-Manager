-- Kiểm tra DUPR ID của học viên (20261211000000_dupr_id.sql). Cần role service_role. Trong giao dịch, huỷ ở cuối.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'chu@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'coach@test.local');
insert into public.coaches (id, slug, display_name, accepting_students) values
  ('c0000000-0000-0000-0000-000000000001', 'thu-dupr', 'Trung tâm thử', true),
  ('c0000000-0000-0000-0000-000000000002', 'thu-dupr-2', 'Trung tâm khác', true);
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu}', 'Quản lý'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'sale', '{coach}', 'Coach');
insert into public.students (id, coach_id, full_name, dupr_id, nz_user_id) values
  ('e0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Một', ' ab12cd ', null),
  ('e0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Hai', null, '90000000-0000-0000-0000-000000000009'),
  ('e0000000-0000-0000-0000-000000000003', 'c0000000-0000-0000-0000-000000000002', 'Ba', 'AB12CD', null);
grant select, update on public.students to service_role;
grant select on public.leads, public.dupr_roster to service_role;

-- 1) ID được chuẩn hoá; trùng ID trong một trung tâm bị chặn; sai dạng bị chặn.
do $$ begin
  assert (select dupr_id from public.students where id = 'e0000000-0000-0000-0000-000000000001') = 'AB12CD', 'chuẩn hoá ID';
  begin
    update public.students set dupr_id = 'ab12cd' where id = 'e0000000-0000-0000-0000-000000000002';
    assert false, 'trùng ID cùng trung tâm';
  exception when unique_violation then null;
  end;
  begin
    update public.students set dupr_id = 'X-1' where id = 'e0000000-0000-0000-0000-000000000002';
    assert false, 'ID sai dạng';
  exception when check_violation then null;
  end;
end $$;

-- 2) Form đăng ký có DUPR ID → học viên tạo từ nhu cầu nhận ID đó.
do $$
declare l uuid; s uuid;
begin
  l := public.submit_lead('thu-dupr', '{"full_name": "Bốn", "phone": "0912345678", "dupr_id": "zz99yy"}');
  assert (select dupr_id from public.leads where id = l) = 'ZZ99YY', 'nhu cầu lưu ID';
  insert into public.students (coach_id, lead_id, full_name) values ('c0000000-0000-0000-0000-000000000001', l, 'Bốn') returning id into s;
  assert (select dupr_id from public.students where id = s) = 'ZZ99YY', 'học viên nhận ID từ nhu cầu';
  l := public.submit_lead('thu-dupr', '{"full_name": "Năm", "phone": "0912345679", "dupr_id": "sai dạng!"}');
  assert (select dupr_id from public.leads where id = l) is null, 'ID sai dạng bỏ qua';
end $$;

-- 3) Coach không nhập file; Quản lý đào tạo nhập file → học viên cùng ID được cập nhật; ID mới có trong file lấy điểm ngay.
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000002';
do $$ begin
  begin
    perform public.import_dupr_roster('c0000000-0000-0000-0000-000000000001', '[{"dupr_id": "AB12CD", "doubles": "3.5"}]');
    assert false, 'coach không nhập file';
  exception when insufficient_privilege then null;
  end;
end $$;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
do $$
declare r jsonb;
begin
  r := public.import_dupr_roster('c0000000-0000-0000-0000-000000000001',
    '[{"dupr_id": "ab12cd", "name": "Mot", "doubles": "3.456", "doubles_rel": "80", "singles": "NR"},
      {"dupr_id": "QQ11WW", "doubles": "4.1"}, {"dupr_id": "x"}]');
  assert (r ->> 'rows')::int = 2 and (r ->> 'matched')::int = 1 and (r ->> 'updated')::int = 1, 'kết quả nhập: ' || r;
  assert (select dupr_current from public.students where id = 'e0000000-0000-0000-0000-000000000001') = 3.46, 'điểm từ file';
  assert (select dupr_start from public.students where id = 'e0000000-0000-0000-0000-000000000001') = 3.46, 'đầu vào điền khi trống';
  update public.students set dupr_id = 'qq11ww' where id = 'e0000000-0000-0000-0000-000000000002';
  assert (select dupr_current from public.students where id = 'e0000000-0000-0000-0000-000000000002') = 4.10, 'ID mới lấy điểm trong file';
  assert (select count(*) from public.dupr_roster) = 2, 'quản lý xem được file';
end $$;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000002';
do $$ begin
  assert (select count(*) from public.dupr_roster) = 0, 'coach không xem file';
end $$;

-- 4) Hàm cho máy chủ NexusZone: người web không gọi được.
do $$ begin
  begin
    perform public.nz_dupr_apply('[]');
    assert false, 'web không gọi nz_dupr_apply';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
set local role service_role;
set local request.jwt.claim.sub = '';
do $$
declare n int;
begin
  -- ID của trung tâm mà người này quản lý (không lấy trung tâm khác).
  assert (select array_agg(x order by x) from public.nz_dupr_ids('a0000000-0000-0000-0000-000000000001') x) = array['AB12CD', 'QQ11WW', 'ZZ99YY'], 'ID theo trung tâm';
  assert not exists (select 1 from public.nz_dupr_ids('a0000000-0000-0000-0000-000000000002')), 'coach không lấy ID';
  -- Điểm cũ hơn không đè; điểm mới hơn đè ở mọi trung tâm.
  n := public.nz_dupr_apply('[{"dupr_id": "AB12CD", "doubles": 3.2, "at": "2020-01-01T00:00:00Z"}]');
  assert n = 1, 'chỉ học viên chưa có thời điểm (trung tâm khác) nhận điểm cũ: ' || n;
  assert (select dupr_current from public.students where id = 'e0000000-0000-0000-0000-000000000001') = 3.46, 'không đè bằng điểm cũ';
  -- (trong giao dịch thử now() không đổi: lùi thời điểm của lần nhập file)
  update public.students set dupr_rated_at = now() - interval '1 day' where id = 'e0000000-0000-0000-0000-000000000001';
  n := public.nz_dupr_apply(jsonb_build_array(jsonb_build_object('dupr_id', 'ab12cd', 'doubles', 3.9, 'at', now())));
  assert n = 2, 'điểm mới cho cả hai trung tâm: ' || n;
  assert (select dupr_current from public.students where id = 'e0000000-0000-0000-0000-000000000003') = 3.90, 'trung tâm khác';
  assert (select dupr_start from public.students where id = 'e0000000-0000-0000-0000-000000000003') = 3.20, 'đầu vào giữ số đầu tiên';
  assert public.nz_dupr_apply('[{"dupr_id": "AB12CD", "doubles": 9}]') = 0, 'điểm ngoài 1–8 bỏ qua';
  -- DUPR ID từ hồ sơ Play cho học viên đã liên kết; ID đã thuộc người khác cùng trung tâm thì bỏ qua.
  assert public.nz_set_dupr_id('90000000-0000-0000-0000-000000000009', 'ab12cd') = 0, 'trùng ID bỏ qua';
  assert public.nz_set_dupr_id('90000000-0000-0000-0000-000000000009', null) = 0, 'ID trống giữ nguyên';
  assert public.nz_set_dupr_id('90000000-0000-0000-0000-000000000009', 'nn22mm') = 1, 'nhận ID từ Play';
  assert (select dupr_id from public.students where id = 'e0000000-0000-0000-0000-000000000002') = 'NN22MM', 'ID mới';
end $$;

rollback;
