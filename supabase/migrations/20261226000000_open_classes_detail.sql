-- Lớp đang tuyển trên trang Tuyển sinh của academy.nexuszone.vn (chủ sản phẩm, 03/12/2026): trang một lớp trước chỉ có
-- ngày khai giảng, lịch chữ và số chỗ. Hàm list_open_classes trả thêm thông tin công khai của lớp: học phí, số buổi,
-- thời lượng, hình thức, các buổi (ngày giờ, đã dạy / sắp tới), HLV dạy chính và trợ giảng (chỉ tên + mã hồ sơ công
-- khai trong team_profiles), sân đã gồm hay chưa, dịch vụ đi kèm. Không có học viên, SĐT hay tiền đã thu.
-- Các cột cũ giữ nguyên tên và thứ tự (máy chủ NexusZone đọc theo tên — backend/src/services/coachManager.js bên
-- pickleball-manager). Chạy lại nhiều lần cũng không sao.

drop function if exists public.list_open_classes(uuid);
create function public.list_open_classes(p_coach uuid)
returns table (
  id uuid, course_id uuid, title text, schedule_text text, venue_id uuid,
  start_date date, seats_total int, seats_left int,
  format text, price int, price_per_session int, minutes_per_session int,
  session_count int, sessions_done int, end_date date,
  include_court boolean, services text[], discount_pct numeric, free_sessions int,
  coach_name text, coach_slug text, coach_avatar text, assistant_name text, assistant_slug text,
  sessions jsonb
)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.course_id, c.title, c.schedule_text, c.venue_id, c.start_date, c.max_students,
    case when c.max_students is null then null
      else greatest(c.max_students - (
        select count(*)::int from public.enrollments e where e.class_id = c.id and e.status = 'dang-hoc'
      ), 0) end,
    c.format, c.price, c.price_per_session, c.minutes_per_session,
    (select count(*)::int from public.class_sessions s where s.class_id = c.id and s.status <> 'huy'),
    (select count(*)::int from public.class_sessions s where s.class_id = c.id and s.status = 'da-day'),
    (select max((s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date) from public.class_sessions s where s.class_id = c.id and s.status <> 'huy'),
    c.include_court, c.services, c.discount_pct, c.free_sessions,
    mc.display_name, mc.slug, mc.avatar_url, ac.display_name, ac.slug,
    coalesce((
      select jsonb_agg(jsonb_build_object(
        'starts_at', s.starts_at, 'ends_at', s.ends_at, 'done', s.status = 'da-day'
      ) order by s.starts_at)
      from public.class_sessions s where s.class_id = c.id and s.status <> 'huy'
    ), '[]'::jsonb)
  from public.classes c
  left join lateral (
    select t.display_name, t.slug, t.avatar_url from public.team_profiles t
    where t.coach_id = c.coach_id and t.user_id = c.main_coach_id and t.is_public limit 1
  ) mc on true
  left join lateral (
    select t.display_name, t.slug from public.team_profiles t
    where t.coach_id = c.coach_id and t.user_id = c.assistant_id and t.is_public limit 1
  ) ac on true
  where c.coach_id = p_coach and c.is_recruiting and c.status in ('sap-dien-ra', 'dang-dien-ra')
  order by c.start_date nulls last, c.created_at;
$$;
revoke all on function public.list_open_classes(uuid) from public;
grant execute on function public.list_open_classes(uuid) to anon, authenticated;
