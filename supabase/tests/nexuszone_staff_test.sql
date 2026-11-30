-- Kiểm tra tài khoản đội ngũ do Admin NexusZone quản lý (20261209000000_nexuszone_staff.sql). Huỷ ở cuối.
begin;

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-0000-0000-000000000001', 'quanly@test.local', now()),
  ('a0000000-0000-0000-0000-000000000002', 'coachb@test.local', now()),
  ('a0000000-0000-0000-0000-000000000003', 'cu@test.local', now());
insert into public.coaches (id, slug, display_name, accepting_students) values ('c0000000-0000-0000-0000-000000000001', 'thu-staff', 'Trung tâm thử', true);
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu}', 'Quản lý'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'quan-ly', '{quan-ly}', 'Quản lý cũ');

-- Chạy lại phần gộp vai trò (dữ liệu thử thêm sau migration): 'quan-ly' → 'chu', cột role thành 'owner'.
update public.coach_members
  set roles = array(select distinct case r when 'quan-ly' then 'chu' else r end from unnest(roles) r)
  where 'quan-ly' = any (roles);

do $$ begin
  assert (select roles = '{chu}' and role = 'owner' from public.coach_members where user_id = 'a0000000-0000-0000-0000-000000000003'), 'quản lý cũ thành toàn quyền';
  assert jsonb_array_length(public.nz_staff_centers()) = 1, 'danh sách trung tâm';
  -- 1) Vai trò sai: chặn; 'quan-ly' đổi thành 'chu'.
  begin
    perform public.nz_staff_add('c0000000-0000-0000-0000-000000000001', 'admin@nz', '99999999-0000-0000-0000-00000000000b', 'coachb', 'Coach B', '{bay-ba}', true);
    assert false, 'vai trò sai';
  exception when raise_exception then assert sqlerrm = 'bad_roles';
  end;
  assert public.nz_staff_roles('{quan-ly,coach,coach}') @> '{chu,coach}' and array_length(public.nz_staff_roles('{quan-ly,coach,coach}'), 1) = 2, 'đổi quan-ly';
  -- 2) Admin thêm coach B (tài khoản do trung tâm tạo): lời mời theo tài khoản, không email.
  assert public.nz_staff_add('c0000000-0000-0000-0000-000000000001', 'admin@nz', '99999999-0000-0000-0000-00000000000b', 'coachb', 'Coach B', '{coach}', true);
  assert (select email is null and roles = '{coach}' and role = 'coach' from public.member_invites where nz_user_id = '99999999-0000-0000-0000-00000000000b'), 'lời mời';
  begin
    perform public.nz_staff_add('c0000000-0000-0000-0000-000000000001', 'admin@nz', '99999999-0000-0000-0000-00000000000b', 'coachb', 'Coach B', '{coach}', true);
    assert false, 'mời trùng';
  exception when raise_exception then assert sqlerrm = 'already_invited';
  end;
  -- Đổi vai trò khi còn chờ đăng nhập.
  assert public.nz_staff_set_roles('c0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-00000000000b', null, '{coach,sale}', null);
  assert (select public.nz_staff_list('c0000000-0000-0000-0000-000000000001') -> 'pending' -> 0 ->> 'username') = 'coachb', 'danh sách chờ';
end $$;

-- 3) Coach B đăng nhập lần đầu (tài khoản NexusZone): nhận lời mời theo nz_user_id.
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub": "a0000000-0000-0000-0000-000000000002", "app_metadata": {"nz_user_id": "99999999-0000-0000-0000-00000000000b"}}';
do $$ begin
  assert public.accept_invite() = 1, 'nhận 1 lời mời';
  assert not public.am_student(), 'coach B chưa là học viên';
end $$;
reset role;
insert into public.students (coach_id, full_name, nz_user_id) values ('c0000000-0000-0000-0000-000000000001', 'Coach B đi học', '99999999-0000-0000-0000-00000000000b');
set local role authenticated;
do $$ begin
  assert public.am_student(), 'coach B cũng là học viên';
end $$;
-- Quản lý đăng nhập bằng NexusZone lần đầu: ghi nz_user_id cho dòng thành viên cũ; thấy tài khoản đội ngũ.
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"sub": "a0000000-0000-0000-0000-000000000001", "app_metadata": {"nz_user_id": "99999999-0000-0000-0000-00000000000a"}}';
do $$ begin
  assert public.accept_invite() = 0, 'không có lời mời';
  assert (select count(*) from public.staff_accounts) = 1, 'xem tài khoản đội ngũ';
end $$;
reset role;

do $$ begin
  assert (select roles @> '{coach,sale}' and cardinality(roles) = 2 and role = 'coach' and nz_user_id = '99999999-0000-0000-0000-00000000000b' from public.coach_members where user_id = 'a0000000-0000-0000-0000-000000000002'), 'coach B vào đội';
  assert (select nz_user_id = '99999999-0000-0000-0000-00000000000a' from public.coach_members where user_id = 'a0000000-0000-0000-0000-000000000001'), 'ghi nz cho quản lý';
  begin
    perform public.nz_staff_add('c0000000-0000-0000-0000-000000000001', 'admin@nz', '99999999-0000-0000-0000-00000000000b', 'coachb', 'Coach B', '{coach}', true);
    assert false, 'đã ở đội';
  exception when raise_exception then assert sqlerrm = 'already_member';
  end;
  -- 4) Admin đổi vai trò thành viên đã vào đội; thành viên cũ (chưa có tài khoản NexusZone) theo user_id.
  assert public.nz_staff_set_roles('c0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-00000000000b', null, '{tro-giang}', 'B');
  assert (select roles = '{tro-giang}' and role = 'tro-giang' and display_name = 'B' from public.coach_members where user_id = 'a0000000-0000-0000-0000-000000000002'), 'đổi vai trò';
  assert public.nz_staff_set_roles('c0000000-0000-0000-0000-000000000001', null, 'a0000000-0000-0000-0000-000000000003', '{co-dong}', null);
  begin
    perform public.nz_staff_set_roles('c0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-0000000000ff', null, '{coach}', null);
    assert false, 'không có';
  exception when raise_exception then assert sqlerrm = 'not_found';
  end;
  -- 5) Gỡ coach B: mất quyền, báo tài khoản do trung tâm tạo, không còn ở đâu khác.
  assert (public.nz_staff_remove('c0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-00000000000b', null) - 'nz_user_id')
    = '{"removed": true, "created_by_academy": true, "elsewhere": false}'::jsonb, 'gỡ coach B';
  assert not exists (select 1 from public.coach_members where user_id = 'a0000000-0000-0000-0000-000000000002'), 'mất quyền';
  -- Thành viên cũ không có tài khoản NexusZone: gỡ theo user_id.
  assert (public.nz_staff_remove('c0000000-0000-0000-0000-000000000001', null, 'a0000000-0000-0000-0000-000000000003') ->> 'removed')::boolean, 'gỡ thành viên cũ';
  -- 6) Thêm lại bằng tài khoản có sẵn: vẫn nhớ là do trung tâm tạo; vai trò quản lý ghi 'quan-ly' ở cột role lời mời.
  assert public.nz_staff_add('c0000000-0000-0000-0000-000000000001', 'admin@nz', '99999999-0000-0000-0000-00000000000b', 'coachb', null, '{sale,chu}', false);
  assert (select role = 'quan-ly' and roles @> '{chu,sale}' from public.member_invites where nz_user_id = '99999999-0000-0000-0000-00000000000b' and accepted_at is null), 'vai trò chính';
  assert (select created_by_academy from public.staff_accounts where nz_user_id = '99999999-0000-0000-0000-00000000000b'), 'nhớ do trung tâm tạo';
end $$;

rollback;
