-- Kiểm tra học viên chấm sao buổi học + ngày sinh đội ngũ (20261214000000_coach_ratings.sql). Huỷ ở cuối.
begin;

insert into auth.users (id, email) values
  ('a1000000-0000-0000-0000-000000000001', 'chu@test.local'),
  ('a1000000-0000-0000-0000-000000000002', 'coach@test.local'),
  ('a1000000-0000-0000-0000-000000000003', 'sale@test.local'),
  ('a1000000-0000-0000-0000-000000000004', 'hv@test.local');
insert into public.coaches (id, slug, display_name, accepting_students) values ('c1000000-0000-0000-0000-000000000001', 'thu-sao', 'Trung tâm thử', true);
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000001', 'owner', '{chu}', 'Quản lý'),
  ('c1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000002', 'sale', '{coach}', 'Hùng'),
  ('c1000000-0000-0000-0000-000000000001', 'a1000000-0000-0000-0000-000000000003', 'sale', '{sale}', 'Sale');
insert into public.students (id, coach_id, full_name, phone, nz_user_id) values
  ('e1000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001', 'Học viên Một', '0912345678', '91000000-0000-0000-0000-000000000001'),
  ('e1000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-000000000001', 'Học viên Hai', '0912345679', '91000000-0000-0000-0000-000000000002');
insert into public.classes (id, coach_id, title, main_coach_id) values
  ('b1000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001', 'Lớp thử', 'a1000000-0000-0000-0000-000000000002');
insert into public.class_sessions (id, coach_id, class_id, starts_at, ends_at, status) values
  ('d1000000-0000-0000-0000-000000000001', 'c1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', now() - interval '3 hours', now() - interval '2 hours', 'da-day'),
  ('d1000000-0000-0000-0000-000000000002', 'c1000000-0000-0000-0000-000000000001', 'b1000000-0000-0000-0000-000000000001', now() + interval '2 days', now() + interval '2 days 1 hour', 'du-kien');
insert into public.attendance (coach_id, session_id, student_id, status) values
  ('c1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 'co-mat'),
  ('c1000000-0000-0000-0000-000000000001', 'd1000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000002', 'vang');

set local role authenticated;
-- 1) Học viên có mặt chấm sao; chấm lại thì ghi đè; buổi chưa học / sao sai bị chặn.
set local request.jwt.claim.sub = 'a1000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"app_metadata": {"nz_user_id": "91000000-0000-0000-0000-000000000001"}}';
do $$ begin
  assert public.rate_session('d1000000-0000-0000-0000-000000000001', 4, 'Hay') = 4, 'chấm 4 sao';
  assert public.rate_session('d1000000-0000-0000-0000-000000000001', 5, null) = 5, 'chấm lại 5 sao';
  assert jsonb_array_length(public.my_ratings()) = 1 and (public.my_ratings() -> 0 ->> 'stars')::int = 5, 'một lượt, 5 sao';
  begin
    perform public.rate_session('d1000000-0000-0000-0000-000000000002', 5, null);
    assert false, 'buổi chưa học không chấm được';
  exception when others then assert sqlerrm like '%not_attended%', sqlerrm;
  end;
  begin
    perform public.rate_session('d1000000-0000-0000-0000-000000000001', 6, null);
    assert false, 'sao ngoài 1–5 bị chặn';
  exception when others then assert sqlerrm like '%bad_stars%', sqlerrm;
  end;
end $$;
-- 2) Học viên vắng không chấm được.
set local request.jwt.claims = '{"app_metadata": {"nz_user_id": "91000000-0000-0000-0000-000000000002"}}';
do $$ begin
  begin
    perform public.rate_session('d1000000-0000-0000-0000-000000000001', 1, null);
    assert false, 'vắng không chấm được';
  exception when others then assert sqlerrm like '%not_attended%', sqlerrm;
  end;
end $$;
set local request.jwt.claims = '{}';
-- 3) Quản lý đào tạo và coach được chấm đọc được; sale không.
set local request.jwt.claim.sub = 'a1000000-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from public.coach_ratings) = 1, 'quản lý thấy đánh giá';
  assert (select staff_user_id from public.coach_ratings) = 'a1000000-0000-0000-0000-000000000002', 'gắn đúng coach dạy';
end $$;
set local request.jwt.claim.sub = 'a1000000-0000-0000-0000-000000000002';
do $$ begin assert (select count(*) from public.coach_ratings) = 1, 'coach thấy đánh giá của mình'; end $$;
set local request.jwt.claim.sub = 'a1000000-0000-0000-0000-000000000003';
do $$ begin assert (select count(*) from public.coach_ratings) = 0, 'sale không thấy'; end $$;
-- 4) Ngày sinh đội ngũ.
do $$ begin
  assert public.set_my_birth_date('c1000000-0000-0000-0000-000000000001', '1995-12-05') = '1995-12-05', 'lưu ngày sinh';
  begin
    perform public.set_my_birth_date('c1000000-0000-0000-0000-000000000001', current_date + 1);
    assert false, 'ngày tương lai bị chặn';
  exception when others then assert sqlerrm like '%bad_date%', sqlerrm;
  end;
end $$;
reset role;
do $$ begin
  assert (select birth_date from public.coach_members where user_id = 'a1000000-0000-0000-0000-000000000003') = '1995-12-05', 'đã ghi';
end $$;

rollback;
