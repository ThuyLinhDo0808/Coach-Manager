-- Email thông báo qua Resend, gửi thẳng từ database (pg_net), nhắc lịch theo giờ bằng pg_cron của Supabase.
-- Web vẫn chỉ dùng khoá công khai; khoá Resend nằm trong Supabase Vault (đặt tay, không nằm trong repo):
--   select vault.create_secret('re_…', 'resend_api_key');
--   select vault.create_secret('NexusZone Academy <thongbao@nexuszone.vn>', 'resend_from');
--   select vault.create_secret('https://coach.nexuszone.vn', 'academy_site_url');
-- Chưa đặt khoá thì không gửi gì, chỉ ghi nhật ký "chua-cau-hinh". Lỗi gửi không bao giờ làm hỏng thao tác chính.
--
-- Sự kiện (bật / tắt kênh Email ở Cài đặt › Thông báo):
--   lead_new          nhu cầu mới            → sale phụ trách (chưa có thì sale + quản lý, cuối cùng Team Leader)
--   payment_proof     học viên báo đã chuyển → Team Leader + quản lý đào tạo
--   absence           học viên tự báo nghỉ   → người dạy buổi đó
--   session_reminder  nhắc lịch học ngày mai → học viên đã liên kết tài khoản NexusZone (19:00 mỗi tối)

do $$
begin
  create extension if not exists pg_net;
exception when others then
  raise notice 'pg_net chưa bật được (bật ở Supabase › Database › Extensions): %', sqlerrm;
end $$;
do $$
begin
  create extension if not exists pg_cron;
exception when others then
  raise notice 'pg_cron chưa bật được (bật ở Supabase › Database › Extensions): %', sqlerrm;
end $$;

-- ---------------------------------------------------------------- nhật ký gửi
create table if not exists public.notify_log (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  kind text not null,
  ref_key text not null,
  to_email text not null,
  subject text not null,
  status text not null check (status in ('da-gui', 'chua-cau-hinh', 'loi')),
  error text,
  created_at timestamptz not null default now(),
  unique (kind, ref_key, to_email)
);
create index if not exists notify_log_coach on public.notify_log (coach_id, created_at desc);
alter table public.notify_log enable row level security;
drop policy if exists "Team Leader xem nhật ký thông báo" on public.notify_log;
create policy "Team Leader xem nhật ký thông báo" on public.notify_log for select to authenticated
  using (public.has_any_role(coach_id, array['chu']));
revoke insert, update, delete on public.notify_log from anon, authenticated;
grant select on public.notify_log to authenticated;

-- ---------------------------------------------------------------- tiện ích
create or replace function public.nz_html(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select replace(replace(replace(replace(coalesce(p, ''), '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), '"', '&quot;');
$$;

-- Kênh Email của một sự kiện đang bật không (mặc định giống src/lib/settings.ts NOTIFY_EVENTS).
create or replace function public.notify_email_on(p_coach uuid, p_event text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select (c.settings -> 'notify' -> 'events' -> p_event ->> 'email')::boolean from public.coaches c where c.id = p_coach),
    p_event in ('lead_new', 'payment_proof', 'absence', 'session_reminder')
  );
$$;

create or replace function public.notify_secret(p_name text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v text;
begin
  execute 'select decrypted_secret from vault.decrypted_secrets where name = $1 limit 1' into v using p_name;
  return v;
exception when others then
  return null;
end;
$$;
revoke all on function public.notify_secret(text) from public, anon, authenticated;

-- Gửi một email (không trùng: mỗi (loại, mã, người nhận) một lần). Không bao giờ ném lỗi.
create or replace function public.send_email(p_coach uuid, p_kind text, p_ref text, p_to text, p_subject text, p_html text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key text := public.notify_secret('resend_api_key');
  v_from text := coalesce(public.notify_secret('resend_from'), 'NexusZone Academy <onboarding@resend.dev>');
  v_status text := 'da-gui';
  v_error text;
begin
  if p_to is null or p_to !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    return;
  end if;
  if exists (select 1 from public.notify_log l where l.kind = p_kind and l.ref_key = p_ref and l.to_email = lower(p_to)) then
    return;
  end if;
  if v_key is null then
    v_status := 'chua-cau-hinh';
  else
    begin
      execute 'select net.http_post(url := $1, body := $2, headers := $3)'
        using 'https://api.resend.com/emails',
          jsonb_build_object('from', v_from, 'to', jsonb_build_array(p_to), 'subject', p_subject,
            'html', '<div style="font-family:system-ui,-apple-system,Segoe UI,sans-serif;font-size:15px;line-height:1.6;color:#14161c">' || p_html ||
              '<p style="color:#8a90a0;font-size:12px;margin-top:24px">Email tự động từ NexusZone Academy. Tắt ở Cài đặt › Thông báo.</p></div>'),
          jsonb_build_object('Authorization', 'Bearer ' || v_key, 'Content-Type', 'application/json');
    exception when others then
      v_status := 'loi';
      v_error := left(sqlerrm, 300);
    end;
  end if;
  insert into public.notify_log (coach_id, kind, ref_key, to_email, subject, status, error)
  values (p_coach, p_kind, p_ref, lower(p_to), left(p_subject, 200), v_status, v_error)
  on conflict do nothing;
exception when others then
  null;
end;
$$;
revoke all on function public.send_email(uuid, text, text, text, text, text) from public, anon, authenticated;

create or replace function public.notify_site()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select rtrim(coalesce(public.notify_secret('academy_site_url'), 'https://coach.nexuszone.vn'), '/');
$$;

-- ---------------------------------------------------------------- nhu cầu mới → sale
create or replace function public.notify_lead_new()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_html text;
begin
  if not public.notify_email_on(new.coach_id, 'lead_new') then
    return null;
  end if;
  v_html := '<p><b>Nhu cầu mới: ' || public.nz_html(new.full_name) || '</b></p>'
    || '<p>SĐT: ' || public.nz_html(coalesce(new.phone, '—')) || '<br>'
    || 'Muốn học: ' || public.nz_html(coalesce(array_to_string(new.interests, ', '), '—')) || '<br>'
    || 'Nguồn: ' || public.nz_html(coalesce(new.origin, '—')) || '</p>'
    || '<p><a href="' || public.notify_site() || '/quan-ly/nhu-cau?id=' || new.id || '#chi-tiet">Mở nhu cầu</a> — gọi trong 24 giờ.</p>';
  for r in
    select distinct u.email
    from public.coach_members m join auth.users u on u.id = m.user_id
    where m.coach_id = new.coach_id
      and (
        (new.assigned_to is not null and m.user_id = new.assigned_to)
        or (new.assigned_to is null and m.roles && array['sale', 'quan-ly'])
        or (new.assigned_to is null and 'chu' = any (m.roles)
            and not exists (select 1 from public.coach_members x where x.coach_id = new.coach_id and x.roles && array['sale', 'quan-ly']))
      )
  loop
    perform public.send_email(new.coach_id, 'lead_new', new.id::text, r.email, 'Nhu cầu mới: ' || new.full_name, v_html);
  end loop;
  return null;
exception when others then
  return null;
end;
$$;
drop trigger if exists notify_lead_new on public.leads;
create trigger notify_lead_new after insert on public.leads for each row execute function public.notify_lead_new();

-- ---------------------------------------------------------------- học viên báo đã chuyển → người xác nhận
create or replace function public.notify_payment_reported()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  v_name text;
  v_html text;
begin
  if new.status <> 'da-bao' or old.status = 'da-bao' or not public.notify_email_on(new.coach_id, 'payment_proof') then
    return null;
  end if;
  select full_name into v_name from public.leads where id = new.lead_id;
  v_html := '<p><b>' || public.nz_html(coalesce(v_name, 'Học viên')) || '</b> báo đã chuyển khoản <b>'
    || to_char(new.pay_now, 'FM999G999G999') || ' đ</b> cho ' || public.nz_html(new.title) || '.</p>'
    || '<p>Nội dung chuyển khoản: ' || public.nz_html(new.memo) || '<br>'
    || case when new.proof_path is not null then 'Có ảnh chuyển khoản.' else 'Không có ảnh — đối chiếu sao kê.' end || '</p>'
    || '<p><a href="' || public.notify_site() || '/quan-ly/nhu-cau?id=' || new.lead_id || '#chi-tiet">Kiểm tra và xác nhận</a></p>';
  for r in
    select distinct u.email from public.coach_members m join auth.users u on u.id = m.user_id
    where m.coach_id = new.coach_id and m.roles && array['chu', 'quan-ly']
  loop
    perform public.send_email(new.coach_id, 'payment_proof', new.id::text, r.email, 'Học viên báo đã chuyển khoản: ' || coalesce(v_name, new.title), v_html);
  end loop;
  return null;
exception when others then
  return null;
end;
$$;
drop trigger if exists notify_payment_reported on public.offers;
create trigger notify_payment_reported after update of status on public.offers for each row execute function public.notify_payment_reported();

-- ---------------------------------------------------------------- học viên tự báo nghỉ → người dạy
create or replace function public.notify_absence()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.class_sessions;
  v_student text;
  v_email text;
  v_title text;
begin
  if not new.by_student or not (new.status = 'bao-nghi' or new.late) then
    return null;
  end if;
  if tg_op = 'UPDATE' and old.by_student and old.status = new.status and old.late = new.late then
    return null;
  end if;
  if not public.notify_email_on(new.coach_id, 'absence') then
    return null;
  end if;
  select * into s from public.class_sessions where id = new.session_id;
  select full_name into v_student from public.students where id = new.student_id;
  select u.email into v_email from auth.users u where u.id = s.teacher_id;
  select coalesce(c.title, s.title, 'Buổi học') into v_title from public.class_sessions x left join public.classes c on c.id = x.class_id where x.id = s.id;
  perform public.send_email(new.coach_id, 'absence', new.session_id::text || ':' || new.student_id::text || ':' || new.status, v_email,
    (case when new.late then 'Báo nghỉ muộn: ' else 'Báo nghỉ: ' end) || coalesce(v_student, 'học viên') || ' · ' || to_char(s.starts_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI'),
    '<p><b>' || public.nz_html(coalesce(v_student, 'Học viên')) || '</b> ' || case when new.late then 'báo nghỉ <b>muộn</b> (đang tính vắng)' else 'báo nghỉ' end
      || ' buổi <b>' || public.nz_html(v_title) || '</b> lúc ' || to_char(s.starts_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM') || '.</p>'
      || case when new.note is not null then '<p>Lý do: ' || public.nz_html(new.note) || '</p>' else '' end
      || '<p><a href="' || public.notify_site() || '/coach/lich-day/' || s.id || '">Mở buổi học</a></p>');
  return null;
exception when others then
  return null;
end;
$$;
drop trigger if exists notify_absence on public.attendance;
create trigger notify_absence after insert or update on public.attendance for each row execute function public.notify_absence();

-- ---------------------------------------------------------------- nhắc lịch học ngày mai (19:00 giờ Việt Nam)
create or replace function public.send_session_reminders()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tomorrow date := ((now() at time zone 'Asia/Ho_Chi_Minh') + interval '1 day')::date;
  r record;
  v_count int := 0;
begin
  for r in
    select st.coach_id, st.id as student_id, st.full_name, u.email,
      string_agg(
        '<li><b>' || to_char(cs.starts_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI') || '</b> · ' || public.nz_html(coalesce(cl.title, cs.title, 'Buổi học'))
          || coalesce(' · ' || public.nz_html(v.name), '') || coalesce(' — ' || public.nz_html(v.address), '') || '</li>',
        '' order by cs.starts_at) as items
    from public.students st
    join auth.users u on (u.raw_app_meta_data ->> 'nz_user_id') = st.nz_user_id::text
    join public.class_sessions cs on cs.coach_id = st.coach_id
    left join public.classes cl on cl.id = cs.class_id
    left join public.venues v on v.id = coalesce(cs.venue_id, cl.venue_id)
    where st.nz_user_id is not null and st.status = 'dang-hoc'
      and cs.status <> 'huy' and cs.kind <> 'hoc-thu'
      and (cs.starts_at at time zone 'Asia/Ho_Chi_Minh')::date = v_tomorrow
      and (
        exists (select 1 from public.enrollments e where e.student_id = st.id and e.class_id = cs.class_id and e.status = 'dang-hoc')
        or exists (select 1 from public.makeups mk where mk.session_id = cs.id and mk.student_id = st.id)
      )
      and not exists (select 1 from public.attendance a where a.session_id = cs.id and a.student_id = st.id)
      and public.notify_email_on(st.coach_id, 'session_reminder')
    group by st.coach_id, st.id, st.full_name, u.email
  loop
    perform public.send_email(r.coach_id, 'session_reminder', r.student_id::text || ':' || v_tomorrow, r.email,
      'Nhắc lịch học ngày mai ' || to_char(v_tomorrow, 'DD/MM'),
      '<p>Chào ' || public.nz_html(r.full_name) || ', ngày mai bạn có lịch học:</p><ul>' || r.items || '</ul>'
        || '<p>Không đi được? <a href="' || public.notify_site() || '/hoc-vien">Báo nghỉ ở khu học viên</a>.</p>');
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;
revoke all on function public.send_session_reminders() from public, anon, authenticated;

do $$
begin
  if exists (select 1 from pg_namespace where nspname = 'cron') then
    begin
      perform cron.unschedule('academy-nhac-lich-hoc');
    exception when others then
      null;
    end;
    -- 12:00 UTC = 19:00 giờ Việt Nam
    perform cron.schedule('academy-nhac-lich-hoc', '0 12 * * *', 'select public.send_session_reminders()');
  end if;
exception when others then
  raise notice 'Chưa đặt được lịch nhắc (pg_cron): %', sqlerrm;
end $$;
