-- Kiểm tra tin nhắn, đặt lịch, tiến trình của khu học viên (20261212000000_portal_chat.sql). Huỷ ở cuối.
begin;

insert into auth.users (id, email) values
  ('a0000000-0000-0000-0000-000000000001', 'chu@test.local'),
  ('a0000000-0000-0000-0000-000000000002', 'coach@test.local'),
  ('a0000000-0000-0000-0000-000000000003', 'sale@test.local'),
  ('a0000000-0000-0000-0000-000000000004', 'hv@test.local'),
  ('a0000000-0000-0000-0000-000000000005', 'hv2@test.local');
insert into public.coaches (id, slug, display_name, accepting_students) values ('c0000000-0000-0000-0000-000000000001', 'thu-chat', 'Trung tâm thử', true);
insert into public.coach_members (coach_id, user_id, role, roles, display_name) values
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner', '{chu}', 'Quản lý'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'sale', '{coach}', 'Hùng'),
  ('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000003', 'sale', '{sale}', 'Sale');
insert into public.students (id, coach_id, full_name, phone, nz_user_id) values
  ('e0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'Học viên Một', '0912345678', '90000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000001', 'Học viên Hai', null, '90000000-0000-0000-0000-000000000002');
insert into public.free_slots (id, coach_id, weekday, start_time, end_time, staff_user_id) values
  ('f1000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 3, '18:00', '20:00', 'a0000000-0000-0000-0000-000000000002');
create temp table t_ids (k text primary key, v uuid) on commit drop;
grant all on t_ids to authenticated;

-- 1) Học viên mở cuộc trò chuyện với coach, gửi tin.
set local role authenticated;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"app_metadata": {"nz_user_id": "90000000-0000-0000-0000-000000000001"}}';
insert into t_ids values ('coach', public.start_thread('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002'));
insert into t_ids values ('center', public.start_thread('c0000000-0000-0000-0000-000000000001', null));
do $$ begin
  assert public.start_thread('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002') = (select v from t_ids where k = 'coach'), 'một cuộc trò chuyện cho mỗi coach';
  perform public.send_message((select v from t_ids where k = 'coach'), 'Chào coach, em muốn hỏi bài tập');
  perform public.send_message((select v from t_ids where k = 'center'), 'Cho em hỏi học phí');
  assert jsonb_array_length(public.my_threads()) = 2, 'học viên thấy 2 cuộc trò chuyện';
  begin
    perform public.send_message((select v from t_ids where k = 'coach'), '   ');
    assert false, 'tin trống bị chặn';
  exception when others then assert sqlerrm like '%empty_message%', sqlerrm;
  end;
end $$;

-- 2) Học viên khác không đọc / gửi được.
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000005';
set local request.jwt.claims = '{"app_metadata": {"nz_user_id": "90000000-0000-0000-0000-000000000002"}}';
do $$ begin
  begin
    perform public.thread_messages((select v from t_ids where k = 'coach'));
    assert false, 'học viên khác không đọc được';
  exception when insufficient_privilege then null;
  end;
  assert jsonb_array_length(public.my_threads()) = 0, 'học viên khác không thấy';
end $$;

-- 3) Coach thấy cuộc trò chuyện gửi mình (không thấy của trung tâm), trả lời được.
set local request.jwt.claims = '{}';
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000002';
do $$
declare r jsonb;
begin
  r := public.staff_threads('c0000000-0000-0000-0000-000000000001');
  assert jsonb_array_length(r) = 1 and (r -> 0 ->> 'unread')::int = 1, 'coach thấy 1 cuộc, 1 tin chưa đọc: ' || r::text;
  perform public.thread_messages((select v from t_ids where k = 'coach'));
  assert (public.staff_threads('c0000000-0000-0000-0000-000000000001') -> 0 ->> 'unread')::int = 0, 'đã đọc';
  perform public.send_message((select v from t_ids where k = 'coach'), 'Chào em, tối nay tập dink nhé');
  begin
    perform public.send_message((select v from t_ids where k = 'center'), 'Không được');
    assert false, 'coach không trả lời thay trung tâm';
  exception when insufficient_privilege then null;
  end;
end $$;

-- 4) Sale và quản lý đào tạo chỉ thấy cuộc trò chuyện với trung tâm; tin nhắn riêng coach chỉ coach đó đọc.
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000003';
do $$ begin
  assert jsonb_array_length(public.staff_threads('c0000000-0000-0000-0000-000000000001')) = 1, 'sale thấy 1';
  perform public.send_message((select v from t_ids where k = 'center'), 'Học phí gói 10 buổi là 6 triệu ạ');
end $$;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
do $$ begin
  assert jsonb_array_length(public.staff_threads('c0000000-0000-0000-0000-000000000001')) = 1, 'quản lý chỉ thấy cuộc nhắn trung tâm';
  begin
    perform public.thread_messages((select v from t_ids where k = 'coach'));
    assert false, 'quản lý không đọc được tin nhắn riêng của coach';
  exception when others then assert sqlerrm like '%not_allowed%', sqlerrm;
  end;
end $$;

-- 5) Học viên thấy tin trả lời chưa đọc; đặt lịch tạo nhu cầu + gửi tin cho coach.
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"app_metadata": {"nz_user_id": "90000000-0000-0000-0000-000000000001"}}';
do $$
declare r jsonb; v_lead uuid;
begin
  r := public.my_threads();
  assert (select sum((x ->> 'unread')::int) from jsonb_array_elements(r) x) = 2, 'học viên có 2 tin chưa đọc: ' || r::text;
  v_lead := public.request_booking('c0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002',
    'f1000000-0000-0000-0000-000000000001', null, '2026-12-16', 'Em rảnh tối thứ 4', null);
  assert v_lead is not null, 'tạo nhu cầu';
  r := public.thread_messages((select v from t_ids where k = 'coach'));
  assert (r -> 'messages' -> -1 ->> 'body') like 'Đặt lịch với Hùng: Thứ 4 18:00–20:00%', 'tin đặt lịch: ' || (r -> 'messages' -> -1 ->> 'body');
  assert jsonb_array_length(public.my_progress()) = 1, 'tiến trình';
end $$;

-- 6) Học viên chưa có SĐT phải nhập khi đặt lịch.
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000005';
set local request.jwt.claims = '{"app_metadata": {"nz_user_id": "90000000-0000-0000-0000-000000000002"}}';
do $$ begin
  begin
    perform public.request_booking('c0000000-0000-0000-0000-000000000001', null, 'f1000000-0000-0000-0000-000000000001', null, null, '', null);
    assert false, 'cần SĐT';
  exception when others then assert sqlerrm like '%phone_required%', sqlerrm;
  end;
end $$;

set local request.jwt.claims = '{"app_metadata": {"nz_user_id": "90000000-0000-0000-0000-0000000000ff"}}';
do $$ begin
  begin
    perform public.set_my_reminder('c0000000-0000-0000-0000-000000000001', false);
    assert false, 'học viên chưa gắn trung tâm thì không đổi được';
  exception when others then assert sqlerrm like '%not_student%', sqlerrm;
  end;
end $$;
set local request.jwt.claims = '{"app_metadata": {"nz_user_id": "90000000-0000-0000-0000-000000000001"}}';
do $$ begin
  assert public.set_my_reminder('c0000000-0000-0000-0000-000000000001', false) = false, 'tắt nhắc lịch';
  assert (public.my_progress() -> 0 ->> 'remind_email')::boolean = false, 'my_progress trả remind_email';
end $$;

-- 4b) Đánh dấu đã xử lý; học viên nhắn mới thì quay lại "Mới".
set local request.jwt.claims = '{}';
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
do $$ begin
  perform public.set_thread_done((select v from t_ids where k = 'center'), true);
  assert (public.staff_threads('c0000000-0000-0000-0000-000000000001') -> 0 ->> 'done')::boolean, 'đã xử lý';
end $$;
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000004';
set local request.jwt.claims = '{"app_metadata": {"nz_user_id": "90000000-0000-0000-0000-000000000001"}}';
do $$ begin perform public.send_message((select v from t_ids where k = 'center'), 'Em hỏi thêm ạ'); end $$;
set local request.jwt.claims = '{}';
set local request.jwt.claim.sub = 'a0000000-0000-0000-0000-000000000001';
do $$ begin
  assert not (public.staff_threads('c0000000-0000-0000-0000-000000000001') -> 0 ->> 'done')::boolean, 'tin mới → quay lại Mới';
end $$;

reset role;
do $$ begin
  assert (select count(*) from public.leads where coach_id = 'c0000000-0000-0000-0000-000000000001' and origin = 'nexuszone' and source = 'Khu học viên') = 1, 'nhu cầu nguồn Khu học viên';
end $$;

rollback;
