-- Kiểm tra cài đặt chỉ Admin sửa (20261210000000_admin_only_settings.sql). Huỷ ở cuối.
begin;

insert into auth.users (id, email) values ('a0000000-0000-0000-0000-000000000001', 'quanly@test.local');
insert into public.coaches (id, slug, display_name, accepting_students, settings) values
  ('c0000000-0000-0000-0000-000000000001', 'thu-admin', 'Trung tâm thử', true, '{"payout": {"account_no": "111111"}, "rules": {"notice_hours": 12}}');
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu}', 'Quản lý');
insert into public.split_rules (coach_id, effective_from, sale_bp, coach_bp, reserve_bp, ops_bp, dev_bp, shareholders)
values ('c0000000-0000-0000-0000-000000000001', '2026-01-01', 1000, 5000, 1000, 1000, 1000, '[{"name": "A", "bp": 1000}]');

-- 1) Quản lý đào tạo (web): không đổi được tên, logo, tài khoản nhận tiền, email thông báo, tỉ lệ chia.
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
do $$
declare q text;
begin
  foreach q in array array[
    $q$update public.coaches set display_name = 'Tên khác' where slug = 'thu-admin'$q$,
    $q$update public.coaches set avatar_url = 'https://x.test/a.png' where slug = 'thu-admin'$q$,
    $q$update public.coaches set settings = jsonb_set(settings, '{payout,account_no}', '"999999"') where slug = 'thu-admin'$q$,
    $q$update public.coaches set settings = jsonb_set(settings, '{notify}', '{"events": {}}') where slug = 'thu-admin'$q$,
    $q$insert into public.split_rules (coach_id, effective_from, sale_bp, coach_bp, reserve_bp, ops_bp, dev_bp) values ('c0000000-0000-0000-0000-000000000001', '2026-06-01', 1000, 6000, 1000, 1000, 1000)$q$,
    $q$delete from public.split_rules where coach_id = 'c0000000-0000-0000-0000-000000000001'$q$
  ] loop
    begin
      execute q;
      -- delete bị chặn bởi quyền bảng; nếu không báo lỗi thì phải không xoá được dòng nào
      assert q like 'delete%' and false, 'phải bị chặn: ' || q;
    exception when insufficient_privilege then null;
    end;
  end loop;
  -- Phần vận hành vẫn sửa được: giới thiệu dài, quy định lớp học.
  update public.coaches set bio = 'Giới thiệu mới', settings = jsonb_set(settings, '{rules,notice_hours}', '24') where slug = 'thu-admin';
  assert (select bio = 'Giới thiệu mới' and settings -> 'rules' ->> 'notice_hours' = '24' and settings -> 'payout' ->> 'account_no' = '111111' from public.coaches where slug = 'thu-admin'), 'quản lý sửa phần vận hành';
  assert (select count(*) from public.split_rules) = 1, 'quản lý vẫn xem được tỉ lệ';
end $$;
reset role;
set local request.jwt.claim.sub = '';

-- 2) Admin (khoá máy chủ, không có auth.uid()): đổi được, kiểm tra dữ liệu.
do $$
declare v jsonb;
begin
  assert public.nz_center_update('c0000000-0000-0000-0000-000000000001',
    '{"display_name": "NexusZone Academy", "tagline": "Học pickleball bài bản", "avatar_url": "https://x.test/logo.png", "payout": {"bank_bin": "970418", "account_no": "96247NZ8504"}, "notify": {"events": {"lead_new": {"email": false}}}}');
  v := public.nz_center_get('c0000000-0000-0000-0000-000000000001');
  assert v ->> 'display_name' = 'NexusZone Academy' and v ->> 'avatar_url' = 'https://x.test/logo.png' and v -> 'payout' ->> 'account_no' = '96247NZ8504', 'đã đổi';
  assert (select settings -> 'rules' ->> 'notice_hours' = '24' from public.coaches where slug = 'thu-admin'), 'không đụng nhóm khác';
  assert jsonb_array_length(v -> 'split_rules') = 1 and jsonb_array_length(v -> 'members') = 1, 'kèm tỉ lệ và thành viên';
  begin
    perform public.nz_center_update('c0000000-0000-0000-0000-000000000001', '{"display_name": "A"}');
    assert false, 'tên quá ngắn';
  exception when raise_exception then assert sqlerrm = 'bad_name';
  end;
  begin
    perform public.nz_center_update('c0000000-0000-0000-0000-000000000001', '{"avatar_url": "javascript:x"}');
    assert false, 'logo sai';
  exception when raise_exception then assert sqlerrm = 'bad_logo';
  end;
  -- Tỉ lệ: thêm mới, tổng sai bị chặn, không xoá dòng cuối.
  perform public.nz_split_rule_set('c0000000-0000-0000-0000-000000000001', '{"effective_from": "2026-12-01", "sale_bp": 1000, "coach_bp": 5000, "reserve_bp": 500, "ops_bp": 1000, "dev_bp": 500, "shareholders": [{"name": "A", "bp": 2000}]}');
  begin
    perform public.nz_split_rule_set('c0000000-0000-0000-0000-000000000001', '{"effective_from": "2027-01-01", "sale_bp": 1000, "coach_bp": 5000, "reserve_bp": 500, "ops_bp": 1000, "dev_bp": 500}');
    assert false, 'tổng không đủ 100%';
  exception when raise_exception then assert sqlerrm = 'split_total_must_be_100';
  end;
  assert public.nz_split_rule_delete('c0000000-0000-0000-0000-000000000001', (select id from public.split_rules where effective_from = '2026-01-01'));
  begin
    perform public.nz_split_rule_delete('c0000000-0000-0000-0000-000000000001', (select id from public.split_rules limit 1));
    assert false, 'giữ ít nhất một tỉ lệ';
  exception when raise_exception then assert sqlerrm = 'last_rule';
  end;
end $$;

rollback;
