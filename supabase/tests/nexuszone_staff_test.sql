-- Kiểm tra tài khoản đội ngũ NexusZone (20261209000000_nexuszone_staff.sql). Trong giao dịch, huỷ ở cuối.
begin;

insert into auth.users (id, email, email_confirmed_at) values
  ('a0000000-0000-0000-0000-000000000001', 'chu@test.local', now()),
  ('a0000000-0000-0000-0000-000000000002', 'coachb@test.local', now());
insert into public.coaches (id, slug, display_name, accepting_students) values ('c0000000-0000-0000-0000-000000000001', 'thu-staff', 'Trung tâm thử', true);
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu}', 'Trung');

do $$ begin
  -- 1) Chỉ Team Leader.
  assert public.nz_staff_is_owner('a0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001'), 'Team Leader';
  assert not public.nz_staff_is_owner('a0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001'), 'không phải Team Leader';
  -- 2) Vai trò sai / Team Leader: chặn.
  begin
    perform public.nz_staff_add('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-00000000000b', 'coachb', 'Coach B', '{chu}', true);
    assert false, 'không thêm Team Leader';
  exception when raise_exception then assert sqlerrm = 'bad_roles';
  end;
  -- 3) Thêm coach B (tài khoản do trung tâm tạo): lời mời theo tài khoản, không email.
  assert public.nz_staff_add('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-00000000000b', 'coachb', 'Coach B', '{coach}', true);
  assert (select email is null and roles = '{coach}' and role = 'coach' from public.member_invites where nz_user_id = '99999999-0000-0000-0000-00000000000b'), 'lời mời';
  begin
    perform public.nz_staff_add('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-00000000000b', 'coachb', 'Coach B', '{coach}', true);
    assert false, 'mời trùng';
  exception when raise_exception then assert sqlerrm = 'already_invited';
  end;
end $$;

-- 4) Coach B đăng nhập lần đầu (tài khoản NexusZone): nhận lời mời theo nz_user_id.
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub": "a0000000-0000-0000-0000-000000000002", "app_metadata": {"nz_user_id": "99999999-0000-0000-0000-00000000000b"}}';
do $$ begin
  assert public.accept_invite() = 1, 'nhận 1 lời mời';
  assert not public.am_student(), 'coach B chưa là học viên';
end $$;
reset role;
-- Coach B dùng email cá nhân, vốn là học viên đã liên kết: vừa đội ngũ vừa học viên.
insert into public.students (coach_id, full_name, nz_user_id) values ('c0000000-0000-0000-0000-000000000001', 'Coach B đi học', '99999999-0000-0000-0000-00000000000b');
set local role authenticated;
do $$ begin
  assert public.am_student(), 'coach B cũng là học viên';
end $$;
-- Team Leader đăng nhập bằng NexusZone lần đầu: ghi nz_user_id cho dòng thành viên cũ.
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
set local request.jwt.claims = '{"sub": "a0000000-0000-0000-0000-000000000001", "app_metadata": {"nz_user_id": "99999999-0000-0000-0000-00000000000a"}}';
do $$ begin
  assert public.accept_invite() = 0, 'không có lời mời';
  -- Team Leader thấy danh sách tài khoản đội ngũ.
  assert (select count(*) from public.staff_accounts) = 1, 'xem tài khoản đội ngũ';
end $$;
reset role;
do $$ begin
  assert (select roles = '{coach}' and nz_user_id = '99999999-0000-0000-0000-00000000000b' from public.coach_members where user_id = 'a0000000-0000-0000-0000-000000000002'), 'coach B vào đội';
  assert (select nz_user_id = '99999999-0000-0000-0000-00000000000a' from public.coach_members where user_id = 'a0000000-0000-0000-0000-000000000001'), 'ghi nz cho Team Leader';
  begin
    perform public.nz_staff_add('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-00000000000b', 'coachb', 'Coach B', '{coach}', true);
    assert false, 'đã ở đội';
  exception when raise_exception then assert sqlerrm = 'already_member';
  end;
  -- 5) Không gỡ được Team Leader.
  begin
    perform public.nz_staff_remove('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-00000000000a');
    assert false, 'không gỡ Team Leader';
  exception when raise_exception then assert sqlerrm = 'is_owner';
  end;
  -- 6) Gỡ coach B: mất quyền, báo tài khoản do trung tâm tạo, không còn ở đâu khác.
  assert public.nz_staff_remove('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-00000000000b')
    = '{"removed": true, "created_by_academy": true, "elsewhere": false}'::jsonb, 'gỡ coach B';
  assert not exists (select 1 from public.coach_members where user_id = 'a0000000-0000-0000-0000-000000000002'), 'mất quyền';
  -- 7) Thêm lại bằng tài khoản có sẵn: vẫn nhớ là do trung tâm tạo; gỡ lời mời đang chờ.
  assert public.nz_staff_add('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-00000000000b', 'coachb', null, '{sale,coach}', false);
  assert (select role = 'coach' from public.member_invites where nz_user_id = '99999999-0000-0000-0000-00000000000b' and accepted_at is null), 'vai trò chính';
  assert (public.nz_staff_remove('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', '99999999-0000-0000-0000-00000000000b') ->> 'removed')::boolean, 'gỡ lời mời';
  assert not exists (select 1 from public.member_invites where nz_user_id = '99999999-0000-0000-0000-00000000000b' and accepted_at is null), 'hết lời mời';
end $$;

rollback;
