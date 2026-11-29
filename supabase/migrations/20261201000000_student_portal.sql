-- Khu học viên (/hoc-vien): học viên đăng nhập bằng tài khoản NexusZone (NexusZone Play).
--
-- Đăng nhập: trang NexusZone hỏi người chơi đồng ý, máy chủ NexusZone (khoá máy chủ của project này,
-- đặt trên Render) tạo / tìm tài khoản Auth cùng email và ghi mã người chơi vào app_metadata.nz_user_id
-- (người dùng không tự sửa được), rồi tạo link đăng nhập một lần cho web Academy. Web Academy chỉ dùng
-- khoá công khai để đổi link lấy phiên.
--
-- Học viên không đọc thẳng bảng nào: mọi thứ đi qua các hàm dưới đây, chỉ trả dữ liệu của học viên có
-- students.nz_user_id = mã người chơi trong phiên. Không trả học phí, số điện thoại, ghi chú nội bộ.

-- Mã người chơi NexusZone của phiên hiện tại (null nếu không phải tài khoản đăng nhập qua NexusZone).
create or replace function public.nz_uid()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  v text := (select auth.jwt()) -> 'app_metadata' ->> 'nz_user_id';
begin
  if v ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return v::uuid;
  end if;
  return null;
end;
$$;
revoke all on function public.nz_uid() from public, anon;
grant execute on function public.nz_uid() to authenticated;

-- Học viên tự báo nghỉ: ghi chú và đánh dấu "học viên tự báo" để coach phân biệt.
alter table public.attendance add column if not exists note text check (char_length(note) <= 300);
alter table public.attendance add column if not exists by_student boolean not null default false;

-- Toàn bộ dữ liệu khu học viên của người đang đăng nhập, theo từng trung tâm đã liên kết.
create or replace function public.my_portal()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'coach_id', s.coach_id,
    'center_name', co.display_name,
    'center_slug', co.slug,
    'center_avatar', co.avatar_url,
    'notice_hours', coalesce((co.settings -> 'rules' ->> 'notice_hours')::int, 12),
    'student', jsonb_build_object(
      'id', s.id, 'full_name', s.full_name, 'status', s.status,
      'dupr_start', s.dupr_start, 'dupr_current', s.dupr_current, 'linked_at', s.nz_linked_at
    ),
    'packages', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'enrollment_id', e.id,
        'class_title', cl.title,
        'sessions_total', e.sessions_total,
        'used', (select count(*) from public.attendance a join public.class_sessions cs on cs.id = a.session_id
                 where a.student_id = s.id and cs.class_id = e.class_id and a.status = any (public.deducted_statuses(s.coach_id))),
        'status', e.status,
        'final_dupr', e.final_dupr
      ) order by e.created_at desc), '[]'::jsonb)
      from public.enrollments e join public.classes cl on cl.id = e.class_id
      where e.student_id = s.id
    ),
    'sessions', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', cs.id,
        'starts_at', cs.starts_at,
        'ends_at', cs.ends_at,
        'class_title', coalesce(cl.title, cs.title),
        'kind', cs.kind,
        'seq', cs.seq,
        'status', cs.status,
        'venue_name', v.name,
        'venue_address', v.address,
        'maps_url', v.maps_url,
        'teacher_name', m.display_name,
        'attendance', a.status,
        'by_student', coalesce(a.by_student, false),
        'note', case when a.by_student then a.note end
      ) order by cs.starts_at), '[]'::jsonb)
      from public.class_sessions cs
      left join public.classes cl on cl.id = cs.class_id
      left join public.venues v on v.id = coalesce(cs.venue_id, cl.venue_id)
      left join public.coach_members m on m.coach_id = cs.coach_id and m.user_id = cs.teacher_id
      left join public.attendance a on a.session_id = cs.id and a.student_id = s.id
      where cs.coach_id = s.coach_id
        and cs.starts_at >= now() - interval '60 days' and cs.starts_at < now() + interval '60 days'
        and (
          exists (select 1 from public.enrollments e where e.student_id = s.id and e.class_id = cs.class_id and e.status <> 'nghi')
          or a.student_id is not null
          or (cs.kind = 'hoc-thu' and cs.lead_id is not null and cs.lead_id = s.lead_id)
        )
    ),
    'feedback', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'session_id', f.session_id,
        'starts_at', cs.starts_at,
        'class_title', coalesce(cl.title, cs.title),
        'seq', cs.seq,
        'teacher_name', m.display_name,
        'scores', f.scores,
        'comment', f.comment,
        'video_url', f.video_url,
        'homework', case when hv.id is not null then jsonb_build_object('title', hv.title, 'youtube_id', hv.youtube_id) end
      ) order by cs.starts_at desc), '[]'::jsonb)
      from public.session_feedback f
      join public.class_sessions cs on cs.id = f.session_id
      left join public.classes cl on cl.id = cs.class_id
      left join public.coach_members m on m.coach_id = f.coach_id and m.user_id = coalesce(f.author_id, cs.teacher_id)
      left join public.videos hv on hv.id = f.homework_video_id
      where f.student_id = s.id and f.shared
    ),
    'videos', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', vd.id, 'title', vd.title, 'youtube_id', vd.youtube_id, 'description', vd.description,
        'level', vd.level, 'duration_text', vd.duration_text
      ) order by vd.sort, vd.created_at desc), '[]'::jsonb)
      from public.videos vd
      where vd.coach_id = s.coach_id and vd.visibility = 'students' and vd.youtube_id is not null
    )
  ) order by co.display_name), '[]'::jsonb)
  from public.students s join public.coaches co on co.id = s.coach_id
  where public.nz_uid() is not null and s.nz_user_id = public.nz_uid();
$$;
revoke all on function public.my_portal() from public, anon;
grant execute on function public.my_portal() to authenticated;

-- Học viên báo nghỉ một buổi sắp tới. Phải báo trước hạn của trung tâm (Quy định lớp học → notice_hours).
-- Lỗi: not_linked, session_not_found, too_late, already_marked.
create or replace function public.report_absence(p_session uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.class_sessions;
  v_student uuid;
  v_hours int;
  v_existing text;
begin
  if public.nz_uid() is null then
    raise exception 'not_linked' using errcode = 'P0001';
  end if;
  select * into v_session from public.class_sessions where id = p_session;
  if v_session.id is null or v_session.status = 'huy' then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;
  select s.id into v_student from public.students s
    where s.coach_id = v_session.coach_id and s.nz_user_id = public.nz_uid()
      and (
        exists (select 1 from public.enrollments e where e.student_id = s.id and e.class_id = v_session.class_id and e.status = 'dang-hoc')
        or (v_session.kind = 'hoc-thu' and v_session.lead_id is not null and v_session.lead_id = s.lead_id)
      )
    limit 1;
  if v_student is null then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;
  v_hours := coalesce((select (c.settings -> 'rules' ->> 'notice_hours')::int from public.coaches c where c.id = v_session.coach_id), 12);
  if now() > v_session.starts_at - make_interval(hours => v_hours) then
    raise exception 'too_late' using errcode = 'P0001', detail = v_hours::text;
  end if;
  select a.status into v_existing from public.attendance a where a.session_id = p_session and a.student_id = v_student;
  if v_existing is not null and v_existing <> 'bao-nghi' then
    raise exception 'already_marked' using errcode = 'P0001';
  end if;
  insert into public.attendance (session_id, student_id, coach_id, status, marked_by, marked_at, note, by_student)
  values (p_session, v_student, v_session.coach_id, 'bao-nghi', (select auth.uid()), now(), nullif(left(trim(p_note), 300), ''), true)
  on conflict (session_id, student_id) do update
    set status = 'bao-nghi', marked_by = excluded.marked_by, marked_at = now(), note = excluded.note, by_student = true;
end;
$$;
revoke all on function public.report_absence(uuid, text) from public, anon;
grant execute on function public.report_absence(uuid, text) to authenticated;

-- Huỷ báo nghỉ (đi học lại) khi buổi chưa bắt đầu và chính học viên đã báo.
create or replace function public.cancel_absence(p_session uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.nz_uid() is null then
    raise exception 'not_linked' using errcode = 'P0001';
  end if;
  delete from public.attendance a
    using public.students s, public.class_sessions cs
    where a.session_id = p_session and a.student_id = s.id and s.nz_user_id = public.nz_uid()
      and cs.id = a.session_id and cs.starts_at > now() and a.status = 'bao-nghi' and a.by_student;
end;
$$;
revoke all on function public.cancel_absence(uuid) from public, anon;
grant execute on function public.cancel_absence(uuid) to authenticated;

-- Học viên tự nhập mã liên kết (NZA-XXXX-XXXX) trung tâm gửi, ngay trên web Academy.
create or replace function public.redeem_my_link(p_code text)
returns table (coach_id uuid, center_name text, student_name text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if public.nz_uid() is null then
    raise exception 'not_linked' using errcode = 'P0001';
  end if;
  return query select * from public.nz_redeem_link(p_code, public.nz_uid(), null);
end;
$$;
revoke all on function public.redeem_my_link(text) from public, anon;
grant execute on function public.redeem_my_link(text) to authenticated;
