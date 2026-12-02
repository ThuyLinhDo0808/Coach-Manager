-- Hỗ trợ (tin nhắn) phía đội ngũ chia 2 tab "Mới" / "Đã xử lý" (chủ sản phẩm, 02/12/2026).
-- Đội ngũ bấm "Đã xong" (hoặc kéo thả sang tab Đã xử lý) → staff_done_at = lúc đó. Học viên nhắn tin mới sau mốc đó
-- thì cuộc trò chuyện tự quay lại tab Mới. Mở lại = xoá mốc. Quyền như trả lời: chat_staff_can().
alter table public.chat_threads add column if not exists staff_done_at timestamptz;

create or replace function public.set_thread_done(p_thread uuid, p_done boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare t public.chat_threads;
begin
  select * into t from public.chat_threads where id = p_thread;
  if t.id is null then
    raise exception 'thread_not_found' using errcode = 'P0002';
  end if;
  if not public.chat_staff_can(t) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.chat_threads set staff_done_at = case when p_done then clock_timestamp() else null end where id = t.id;
  return p_done;
end;
$$;
revoke all on function public.set_thread_done(uuid, boolean) from public, anon;
grant execute on function public.set_thread_done(uuid, boolean) to authenticated;

-- staff_threads trả thêm 'done' (đã xử lý và học viên chưa nhắn gì mới sau đó).
create or replace function public.staff_threads(p_coach uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(x order by x ->> 'last_at' desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', t.id, 'last_at', t.last_at, 'staff_user_id', t.staff_user_id,
      'student', jsonb_build_object('id', s.id, 'name', s.full_name),
      'to', public.chat_staff_face(t.coach_id, t.staff_user_id),
      'last', (select jsonb_build_object('body', m.body, 'from_student', m.from_student, 'created_at', m.created_at)
               from public.chat_messages m where m.thread_id = t.id order by m.created_at desc limit 1),
      'unread', (select count(*) from public.chat_messages m where m.thread_id = t.id and m.from_student
                 and m.created_at > coalesce(t.staff_read_at, '-infinity')),
      'done', t.staff_done_at is not null and t.staff_done_at >= coalesce(
                (select max(m.created_at) from public.chat_messages m where m.thread_id = t.id and m.from_student), '-infinity')
    ) as x
    from public.chat_threads t
    join public.students s on s.id = t.student_id
    where t.coach_id = p_coach and public.chat_staff_can(t)
  ) q;
$$;
