-- Điểm danh bằng QR: mỗi buổi có một mã (coach mở ở trang buổi học, in hoặc đưa điện thoại cho học viên quét).
-- QR mở /hoc-vien/diem-danh/<buổi>?ma=<mã> ở khu học viên (đăng nhập bằng tài khoản NexusZone); học viên bấm
-- "Tôi có mặt" → điểm danh có mặt. Chỉ nhận trong khoảng 30 phút trước giờ học tới 30 phút sau giờ kết thúc.
-- Coach vẫn sửa được điểm danh như thường; người tự điểm danh ghi giờ ở attendance.checked_in_at.

alter table public.class_sessions add column if not exists checkin_code text check (checkin_code ~ '^[A-Z0-9]{6,12}$');
alter table public.attendance add column if not exists checked_in_at timestamptz;

-- Mã QR của buổi (tạo khi chưa có; p_rotate = true để đổi mã, ví dụ khi ảnh QR bị chia sẻ ra ngoài).
-- Người dạy / trợ giảng của buổi, Team Leader, quản lý. Lỗi: not_allowed, session_not_found.
create or replace function public.session_checkin_code(p_session uuid, p_rotate boolean default false)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.class_sessions;
  v_code text;
begin
  select * into s from public.class_sessions where id = p_session for update;
  if s.id is null or s.status = 'huy' or s.kind = 'hoc-thu' then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;
  if not (public.has_any_role(s.coach_id, array['chu', 'quan-ly']) or public.works_in_session(p_session)) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if s.checkin_code is not null and not p_rotate then
    return s.checkin_code;
  end if;
  -- gen_random_uuid có sẵn trong Postgres (không cần pgcrypto, vốn nằm ở schema extensions trên Supabase).
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  update public.class_sessions set checkin_code = v_code where id = p_session;
  return v_code;
end;
$$;
revoke all on function public.session_checkin_code(uuid, boolean) from public, anon;
grant execute on function public.session_checkin_code(uuid, boolean) to authenticated;

-- Học viên tự điểm danh có mặt bằng mã QR. Trả 'ok' hoặc 'already' (đã có mặt).
-- Lỗi: not_linked, session_not_found, bad_code, not_open.
create or replace function public.student_checkin(p_session uuid, p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.class_sessions;
  v_student uuid;
  v_status text;
begin
  if public.nz_uid() is null then
    raise exception 'not_linked' using errcode = 'P0001';
  end if;
  select * into s from public.class_sessions where id = p_session;
  if s.id is null or s.status = 'huy' or s.kind = 'hoc-thu' then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;
  select st.id into v_student from public.students st
    where st.coach_id = s.coach_id and st.nz_user_id = public.nz_uid()
      and (
        exists (select 1 from public.enrollments e where e.student_id = st.id and e.class_id = s.class_id and e.status = 'dang-hoc')
        or exists (select 1 from public.makeups mk where mk.session_id = s.id and mk.student_id = st.id)
      )
    limit 1;
  if v_student is null then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;
  if s.checkin_code is null or upper(trim(coalesce(p_code, ''))) <> s.checkin_code then
    raise exception 'bad_code' using errcode = 'P0001';
  end if;
  if now() < s.starts_at - interval '30 minutes' or now() > s.ends_at + interval '30 minutes' then
    raise exception 'not_open' using errcode = 'P0001';
  end if;
  select a.status into v_status from public.attendance a where a.session_id = p_session and a.student_id = v_student;
  if v_status = 'co-mat' then
    return 'already';
  end if;
  -- Có mặt thật: ghi đè báo nghỉ / vắng nếu có (học viên đến dù đã báo nghỉ).
  insert into public.attendance (session_id, student_id, coach_id, status, marked_by, marked_at, checked_in_at, by_student, late, note)
  values (p_session, v_student, s.coach_id, 'co-mat', (select auth.uid()), now(), now(), false, false, null)
  on conflict (session_id, student_id) do update
    set status = 'co-mat', marked_by = excluded.marked_by, marked_at = now(), checked_in_at = now(), by_student = false, late = false, note = null;
  return 'ok';
end;
$$;
revoke all on function public.student_checkin(uuid, text) from public, anon;
grant execute on function public.student_checkin(uuid, text) to authenticated;
