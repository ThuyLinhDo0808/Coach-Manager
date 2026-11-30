-- Email cho các sự kiện còn lại của Cài đặt › Thông báo (kênh Email), dùng chung send_email của
-- 20261204000000_email_notify.sql:
--   review_new          đánh giá mới                     → Team Leader (ngay khi có)
--   lead_overdue        nhu cầu quá 24 giờ chưa gọi       → sale phụ trách (chưa có thì sale + quản lý)   ┐
--   attendance_missing  buổi đã qua chưa điểm danh        → người dạy buổi đó                             │ gom 1 email / người,
--   package_low         gói còn ≤ 2 buổi (hoặc hết)       → người chốt gói (chưa có thì quản lý)          │ 08:00 mỗi sáng (pg_cron)
--   birthday            sinh nhật học viên trong 3 ngày   → coach chính của lớp + quản lý                 ┘
-- Mặc định kênh Email của các sự kiện này giống src/lib/settings.ts (chỉ review_new bật sẵn).

-- review_new bật email sẵn.
create or replace function public.notify_email_on(p_coach uuid, p_event text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select (c.settings -> 'notify' -> 'events' -> p_event ->> 'email')::boolean from public.coaches c where c.id = p_coach),
    p_event in ('lead_new', 'payment_proof', 'absence', 'session_reminder', 'review_new')
  );
$$;

-- ---------------------------------------------------------------- đánh giá mới → Team Leader
create or replace function public.notify_review_new()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  if not public.notify_email_on(new.coach_id, 'review_new') then
    return null;
  end if;
  for r in
    select distinct u.email from public.coach_members m join auth.users u on u.id = m.user_id
    where m.coach_id = new.coach_id and 'chu' = any (m.roles)
  loop
    perform public.send_email(new.coach_id, 'review_new', new.id::text, r.email,
      'Đánh giá mới ' || new.rating || '★ từ ' || new.author_name,
      '<p><b>' || public.nz_html(new.author_name) || '</b> đánh giá <b>' || new.rating || '/5</b>.</p>'
        || case when new.body is not null then '<p>“' || public.nz_html(left(new.body, 600)) || '”</p>' else '' end
        || '<p><a href="' || public.notify_site() || '/quan-ly/hoc-vien/danh-gia">Xem đánh giá</a></p>');
  end loop;
  return null;
exception when others then
  return null;
end;
$$;
drop trigger if exists notify_review_new on public.reviews;
create trigger notify_review_new after insert on public.reviews for each row execute function public.notify_review_new();

-- ---------------------------------------------------------------- cảnh báo buổi sáng
-- Gom theo (trung tâm, sự kiện, người nhận): mỗi người nhận một email liệt kê các mục, không gửi lại mục đã báo
-- (mã chống trùng theo ngày cho quá hạn / chưa điểm danh, theo số buổi còn lại cho gói, theo năm cho sinh nhật).
create or replace function public.send_morning_alerts()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  v_site text := public.notify_site();
  r record;
  v_count int := 0;
begin
  -- 1) Nhu cầu quá 24 giờ chưa gọi.
  for r in
    with due as (
      select l.* from public.leads l
      where l.status = 'moi' and l.created_at < now() - interval '24 hours'
        and public.notify_email_on(l.coach_id, 'lead_overdue')
    ), rec as (
      select d.coach_id, d.id, d.full_name, d.phone, u.email
      from due d join public.coach_members m on m.coach_id = d.coach_id join auth.users u on u.id = m.user_id
      where (d.assigned_to is not null and m.user_id = d.assigned_to)
         or (d.assigned_to is null and m.roles && array['sale', 'quan-ly'])
    )
    select coach_id, email, count(*) as n,
      string_agg('<li><a href="' || v_site || '/quan-ly/nhu-cau?id=' || id || '#chi-tiet">' || public.nz_html(full_name) || '</a> · ' || public.nz_html(coalesce(phone, '—')) || '</li>', '' order by full_name) as items
    from rec group by coach_id, email
  loop
    perform public.send_email(r.coach_id, 'lead_overdue', v_today::text, r.email,
      r.n || ' nhu cầu quá 24 giờ chưa gọi', '<p>Các nhu cầu sau vẫn ở trạng thái <b>Mới</b> sau hơn 24 giờ:</p><ul>' || r.items || '</ul>');
    v_count := v_count + 1;
  end loop;

  -- 2) Buổi đã qua (3 ngày gần đây) chưa điểm danh.
  for r in
    select cs.coach_id, u.email, count(*) as n,
      string_agg('<li><a href="' || v_site || '/coach/lich-day/' || cs.id || '">' || to_char(cs.starts_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI') || ' · '
        || public.nz_html(coalesce(cl.title, cs.title, 'Buổi học')) || '</a></li>', '' order by cs.starts_at) as items
    from public.class_sessions cs
    left join public.classes cl on cl.id = cs.class_id
    join auth.users u on u.id = cs.teacher_id
    where cs.status <> 'huy' and cs.kind <> 'hoc-thu'
      and cs.ends_at < now() and cs.starts_at > now() - interval '3 days'
      and not exists (select 1 from public.attendance a where a.session_id = cs.id)
      and (exists (select 1 from public.enrollments e where e.class_id = cs.class_id and e.status = 'dang-hoc')
        or exists (select 1 from public.makeups mk where mk.session_id = cs.id))
      and public.notify_email_on(cs.coach_id, 'attendance_missing')
    group by cs.coach_id, u.email
  loop
    perform public.send_email(r.coach_id, 'attendance_missing', v_today::text, r.email,
      r.n || ' buổi chưa điểm danh', '<p>Điểm danh để học viên được trừ buổi đúng và tiền dạy được tính:</p><ul>' || r.items || '</ul>');
    v_count := v_count + 1;
  end loop;

  -- 3) Gói còn ≤ 2 buổi (hoặc đã hết) — mời học tiếp / tốt nghiệp. Báo lại khi số buổi còn lại đổi.
  for r in
    with low as (
      select e.*, greatest(e.sessions_total - public.enrollment_used(e.id), 0) as left_n
      from public.enrollments e
      where e.status = 'dang-hoc' and e.sessions_total is not null and public.notify_email_on(e.coach_id, 'package_low')
    ), rec as (
      select lo.coach_id, lo.id, lo.left_n, st.id as student_id, st.full_name, cl.title, u.email
      from low lo
      join public.students st on st.id = lo.student_id
      join public.classes cl on cl.id = lo.class_id
      join public.coach_members m on m.coach_id = lo.coach_id
      join auth.users u on u.id = m.user_id
      where lo.left_n <= 2
        and ((lo.closer_id is not null and m.user_id = lo.closer_id) or (lo.closer_id is null and 'quan-ly' = any (m.roles)))
    )
    select coach_id, email, string_agg(id::text || ':' || left_n, ',' order by id) as ref, count(*) as n,
      string_agg('<li><a href="' || v_site || '/quan-ly/hoc-vien/' || student_id || '">' || public.nz_html(full_name) || '</a> · ' || public.nz_html(title)
        || ' · ' || case when left_n = 0 then 'hết buổi' else 'còn ' || left_n || ' buổi' end || '</li>', '' order by left_n, full_name) as items
    from rec group by coach_id, email
  loop
    perform public.send_email(r.coach_id, 'package_low', md5(r.ref), r.email,
      r.n || ' gói sắp hết buổi', '<p>Mời học tiếp hoặc tốt nghiệp:</p><ul>' || r.items || '</ul>');
    v_count := v_count + 1;
  end loop;

  -- 4) Sinh nhật học viên trong 3 ngày tới.
  for r in
    with bd as (
      select st.*, make_date(extract(year from v_today)::int, extract(month from st.birth_date)::int,
        least(extract(day from st.birth_date)::int, case when extract(month from st.birth_date) = 2 then 28 else 31 end)) as this_year
      from public.students st
      where st.birth_date is not null and st.status <> 'da-nghi' and public.notify_email_on(st.coach_id, 'birthday')
    ), soon as (
      -- Qua năm mới: sinh nhật đầu tháng 1 khi hôm nay cuối tháng 12.
      select bd.id, bd.coach_id, bd.full_name,
        (case when bd.this_year < v_today then (bd.this_year + interval '1 year')::date else bd.this_year end) as this_year
      from bd
    ), soon2 as (
      select * from soon where this_year between v_today and v_today + 3
    ), rec as (
      select s.coach_id, s.id, s.full_name, s.this_year, u.email
      from soon2 s join public.coach_members m on m.coach_id = s.coach_id join auth.users u on u.id = m.user_id
      where 'quan-ly' = any (m.roles)
         or m.user_id in (select c.main_coach_id from public.enrollments e join public.classes c on c.id = e.class_id
                          where e.student_id = s.id and e.status = 'dang-hoc')
    )
    select coach_id, email, string_agg(id::text, ',' order by id) || ':' || extract(year from v_today) as ref, count(*) as n,
      string_agg('<li>' || to_char(this_year, 'DD/MM') || ' · <a href="' || v_site || '/quan-ly/hoc-vien/' || id || '">' || public.nz_html(full_name) || '</a></li>', '' order by this_year) as items
    from rec group by coach_id, email
  loop
    perform public.send_email(r.coach_id, 'birthday', md5(r.ref), r.email,
      r.n || ' học viên sắp sinh nhật', '<p>Sinh nhật trong 3 ngày tới — nhớ chúc mừng học viên:</p><ul>' || r.items || '</ul>');
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;
revoke all on function public.send_morning_alerts() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    begin
      perform cron.unschedule('academy-canh-bao-sang');
    exception when others then
      null;
    end;
    -- 01:00 UTC = 08:00 giờ Việt Nam
    perform cron.schedule('academy-canh-bao-sang', '0 1 * * *', 'select public.send_morning_alerts()');
  end if;
exception when others then
  raise notice 'Chưa đặt được lịch cảnh báo sáng (pg_cron): %', sqlerrm;
end $$;
