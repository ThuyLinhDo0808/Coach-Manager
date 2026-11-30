-- Đợt sửa logic (30/11/2026):
-- 1. Thanh toán: học viên tải ảnh chuyển khoản ở trang /thanh-toan (bắt buộc khi bật Cài đặt › Thanh toán ›
--    "phải gửi ảnh chuyển khoản"); Team Leader hoặc quản lý đào tạo xác nhận offer.
-- 2. Báo nghỉ muộn: quá hạn vẫn ghi, tính như vắng (trừ buổi theo quy định), đánh dấu late; coach đổi được.
-- 3. Phí học thử: ghi thu ở buổi học thử (category phi-hoc-thu); offer tự trừ phí đã thu khi bật trial_deduct.
-- 4. Hoàn phí theo Quy định lớp học (refund_after_sessions, refund_pct).
-- 5. Tự chia nhu cầu mới cho sale xoay vòng khi Cài đặt › Chia nhu cầu = xoay vòng.

-- ---------------------------------------------------------------- 1. thanh toán
alter table public.offers add column if not exists proof_path text check (char_length(proof_path) <= 300);
alter table public.offers add column if not exists trial_deduction int not null default 0 check (trial_deduction >= 0);

-- Offer còn nhận ảnh: đúng trung tâm + mã link, đang chờ / đã báo, chưa hết hạn.
create or replace function public.offer_upload_ok(p_coach text, p_token text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.offers o
    where o.coach_id::text = p_coach and o.token::text = p_token and o.status in ('cho', 'da-bao')
      and (o.expires_on is null or o.expires_on >= (now() at time zone 'Asia/Ho_Chi_Minh')::date)
  );
$$;
revoke all on function public.offer_upload_ok(text, text) from public;
grant execute on function public.offer_upload_ok(text, text) to anon, authenticated;

-- Ảnh chuyển khoản của học viên: chung-tu/<coach_id>/offer/<token>/<tệp>. Ai có link thanh toán (mã bí mật) mới tải được;
-- chỉ Team Leader / quản lý / cổ đông xem (chính sách đọc sẵn có của kho chung-tu theo thư mục đầu = mã trung tâm).
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    drop policy if exists "Học viên tải ảnh chuyển khoản" on storage.objects;
    create policy "Học viên tải ảnh chuyển khoản" on storage.objects for insert to anon, authenticated
      with check (
        bucket_id = 'chung-tu' and (storage.foldername(name))[2] = 'offer'
        and public.offer_upload_ok((storage.foldername(name))[1], (storage.foldername(name))[3])
      );
  end if;
end $$;

create or replace function public.get_offer(p_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'title', o.title,
    'student_name', l.full_name,
    'list_price', o.list_price,
    'discount_pct', o.discount_pct,
    'amount', o.amount,
    'pay_now', o.pay_now,
    'memo', o.memo,
    'expires_on', o.expires_on,
    'status', o.status,
    'coach_name', c.display_name,
    'payout', coalesce(c.settings -> 'payout', '{}'::jsonb),
    'zalo', c.contacts ->> 'zalo',
    'require_proof', coalesce((c.settings -> 'collect' ->> 'require_proof')::boolean, true),
    'has_proof', o.proof_path is not null,
    'coach_id', o.coach_id,
    'trial_deduction', o.trial_deduction
  )
  from public.offers o
  join public.leads l on l.id = o.lead_id
  join public.coaches c on c.id = o.coach_id
  where o.token = p_token;
$$;

drop function if exists public.report_offer_paid(uuid);
create or replace function public.report_offer_paid(p_token uuid, p_proof text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.offers;
  v_need boolean;
begin
  select * into v from public.offers
    where token = p_token and status = 'cho' and (expires_on is null or expires_on >= (now() at time zone 'Asia/Ho_Chi_Minh')::date);
  if v.id is null then
    return false;
  end if;
  if p_proof is not null and p_proof not like v.coach_id::text || '/offer/' || v.token::text || '/%' then
    raise exception 'bad_proof' using errcode = 'P0001';
  end if;
  select coalesce((c.settings -> 'collect' ->> 'require_proof')::boolean, true) into v_need from public.coaches c where c.id = v.coach_id;
  if v_need and p_proof is null then
    raise exception 'proof_required' using errcode = 'P0001';
  end if;
  update public.offers set status = 'da-bao', reported_at = now(), proof_path = coalesce(p_proof, proof_path) where id = v.id;
  insert into public.lead_notes (coach_id, lead_id, author_id, body, kind)
  values (v.coach_id, v.lead_id, null,
    'Học viên báo đã chuyển khoản ' || v.pay_now || ' đ (' || v.memo || ')' || case when p_proof is not null then ', có ảnh chuyển khoản' else '' end || '. Chờ xác nhận tiền.',
    'he-thong');
  return true;
end;
$$;
revoke all on function public.report_offer_paid(uuid, text) from public;
grant execute on function public.report_offer_paid(uuid, text) to anon, authenticated;

create or replace function public.confirm_offer(p_offer uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.offers;
  v_student uuid;
begin
  select * into v from public.offers where id = p_offer for update;
  if v.id is null or v.status not in ('cho', 'da-bao') then
    raise exception 'offer_not_open';
  end if;
  -- Team Leader hoặc quản lý đào tạo xác nhận (đối chiếu ảnh chuyển khoản / sao kê).
  if not public.has_any_role(v.coach_id, array['chu', 'quan-ly']) then
    raise exception 'owner_only' using errcode = '42501';
  end if;
  v_student := public.close_lead(v.lead_id, v.class_id, v.amount, coalesce(v.closer_id, v.created_by));
  update public.offers set status = 'da-xac-nhan', confirmed_at = now() where id = p_offer;
  if v.pay_now > 0 then
    insert into public.ledger (coach_id, kind, category, amount, description, student_id, class_id, offer_id, recorded_by)
    values (
      v.coach_id, 'thu', case when v.pay_now < v.amount then 'tien-coc' else 'tien-goi' end, v.pay_now,
      left(v.title || ' · ' || (select full_name from public.leads where id = v.lead_id), 200),
      v_student, v.class_id, v.id, (select auth.uid())
    );
  end if;
  return v_student;
end;
$$;

-- ---------------------------------------------------------------- 2. báo nghỉ muộn
alter table public.attendance add column if not exists late boolean not null default false;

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
  v_late boolean;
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
        or exists (select 1 from public.makeups mk where mk.session_id = p_session and mk.student_id = s.id)
      )
    limit 1;
  if v_student is null then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;
  v_hours := coalesce((select (c.settings -> 'rules' ->> 'notice_hours')::int from public.coaches c where c.id = v_session.coach_id), 12);
  if now() >= v_session.starts_at then
    raise exception 'too_late' using errcode = 'P0001', detail = v_hours::text;
  end if;
  -- Quá hạn báo nghỉ: vẫn ghi nhưng là "báo muộn" — tính như vắng (trừ buổi theo quy định); coach đổi sang
  -- Báo nghỉ nếu muốn không trừ.
  v_late := now() > v_session.starts_at - make_interval(hours => v_hours);
  select a.status into v_existing from public.attendance a where a.session_id = p_session and a.student_id = v_student;
  if v_existing is not null and not exists (
    select 1 from public.attendance a where a.session_id = p_session and a.student_id = v_student
      and a.by_student and (a.status = 'bao-nghi' or a.late)
  ) then
    raise exception 'already_marked' using errcode = 'P0001';
  end if;
  insert into public.attendance (session_id, student_id, coach_id, status, marked_by, marked_at, note, by_student, late)
  values (p_session, v_student, v_session.coach_id, case when v_late then 'vang' else 'bao-nghi' end, (select auth.uid()), now(),
    nullif(left(trim(p_note), 300), ''), true, v_late)
  on conflict (session_id, student_id) do update
    set status = excluded.status, marked_by = excluded.marked_by, marked_at = now(), note = excluded.note, by_student = true, late = excluded.late;
end;
$$;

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
      and cs.id = a.session_id and cs.starts_at > now() and a.by_student and (a.status = 'bao-nghi' or a.late);
end;
$$;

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
        'used', public.enrollment_used(e.id),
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
        'late', coalesce(a.late, false),
        'note', case when a.by_student then a.note end,
        'makeup', exists (select 1 from public.makeups mk where mk.session_id = cs.id and mk.student_id = s.id)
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
          or exists (select 1 from public.makeups mk where mk.session_id = cs.id and mk.student_id = s.id)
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

-- ---------------------------------------------------------------- 3. phí học thử
alter table public.ledger drop constraint if exists ledger_category_check;
alter table public.ledger add constraint ledger_category_check check (category in (
  'tien-goi', 'phi-buoi', 'tien-coc', 'phi-hoc-thu', 'thue-san', 'dung-cu', 'hoa-hong', 'luong', 'hoan-tien', 'khac'
));
alter table public.class_sessions add column if not exists trial_fee_paid int check (trial_fee_paid >= 0);

-- Ghi đã thu phí học thử của một buổi học thử (sale, quản lý, Team Leader). Trả số tiền đã ghi.
-- Lỗi: not_allowed, session_not_found, already_paid, no_fee.
create or replace function public.record_trial_fee(p_session uuid, p_amount int default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.class_sessions;
  v_fee int;
  v_name text;
begin
  select * into s from public.class_sessions where id = p_session for update;
  if s.id is null or s.kind <> 'hoc-thu' or s.status = 'huy' then
    raise exception 'session_not_found' using errcode = 'P0001';
  end if;
  if not public.has_any_role(s.coach_id, array['chu', 'quan-ly', 'sale']) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if coalesce(s.trial_fee_paid, 0) > 0 then
    raise exception 'already_paid' using errcode = 'P0001';
  end if;
  v_fee := coalesce(p_amount, (select (c.settings -> 'rules' ->> 'trial_fee')::int from public.coaches c where c.id = s.coach_id), 0);
  if v_fee <= 0 then
    raise exception 'no_fee' using errcode = 'P0001';
  end if;
  select l.full_name into v_name from public.leads l where l.id = s.lead_id;
  update public.class_sessions set trial_fee_paid = v_fee where id = s.id;
  insert into public.ledger (coach_id, kind, category, amount, description, recorded_by)
  values (s.coach_id, 'thu', 'phi-hoc-thu', v_fee, left('Phí học thử · ' || coalesce(v_name, s.title, 'học viên'), 200), (select auth.uid()));
  return v_fee;
end;
$$;
revoke all on function public.record_trial_fee(uuid, int) from public, anon;
grant execute on function public.record_trial_fee(uuid, int) to authenticated;

-- Phí học thử đã thu của một nhu cầu và chưa trừ vào offer nào (để offer tự trừ).
create or replace function public.trial_fee_credit(p_lead uuid)
returns int
language sql
stable
security definer
set search_path = ''
as $$
  select greatest(
    coalesce((select sum(cs.trial_fee_paid) from public.class_sessions cs where cs.lead_id = p_lead and cs.kind = 'hoc-thu' and cs.trial_fee_paid > 0), 0)
    - coalesce((select sum(o.trial_deduction) from public.offers o where o.lead_id = p_lead and o.status <> 'huy'), 0),
    0
  )::int
  where exists (select 1 from public.leads l where l.id = p_lead and public.has_any_role(l.coach_id, array['chu', 'quan-ly', 'sale']));
$$;
revoke all on function public.trial_fee_credit(uuid) from public, anon;
grant execute on function public.trial_fee_credit(uuid) to authenticated;

-- ---------------------------------------------------------------- 4. hoàn phí
-- Số tiền hoàn của một đăng ký theo Quy định lớp học: được hoàn khi đã học ≤ refund_after_sessions buổi;
-- hoàn refund_pct% phần học phí của các buổi còn lại, không quá số đã đóng trừ phần đã học.
create or replace function public.refund_quote(p_enrollment uuid)
returns table (allowed boolean, reason text, used int, total int, amount int, paid int)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  e public.enrollments;
  v_after int;
  v_pct int;
  v_used int;
  v_paid int;
  v_base int;
  v_amount int;
begin
  select * into e from public.enrollments where id = p_enrollment;
  if e.id is null or not public.has_any_role(e.coach_id, array['chu', 'quan-ly']) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select coalesce((c.settings -> 'rules' ->> 'refund_after_sessions')::int, 2), coalesce((c.settings -> 'rules' ->> 'refund_pct')::int, 70)
    into v_after, v_pct from public.coaches c where c.id = e.coach_id;
  v_used := public.enrollment_used(e.id);
  select coalesce(sum(case when l.kind = 'thu' then l.amount when l.category = 'hoan-tien' then -l.amount else 0 end), 0)::int
    into v_paid from public.ledger l where l.coach_id = e.coach_id and l.student_id = e.student_id
      and (l.class_id = e.class_id or l.class_id is null);
  v_base := coalesce(nullif(e.price_per_session, 0), case when e.sessions_total > 0 then e.price / e.sessions_total end, 0);
  if e.status <> 'dang-hoc' then
    return query select false, 'not_active'::text, v_used, e.sessions_total, 0, v_paid;
    return;
  end if;
  if v_after <= 0 or v_pct <= 0 then
    return query select false, 'no_refund'::text, v_used, e.sessions_total, 0, v_paid;
    return;
  end if;
  if e.sessions_total is null or e.sessions_total <= 0 then
    return query select false, 'per_session'::text, v_used, e.sessions_total, 0, v_paid;
    return;
  end if;
  if v_used > v_after then
    return query select false, 'too_many_sessions'::text, v_used, e.sessions_total, 0, v_paid;
    return;
  end if;
  v_amount := ((e.price::bigint * greatest(e.sessions_total - v_used, 0) / e.sessions_total) * v_pct / 100)::int;
  v_amount := least(v_amount, greatest(v_paid - v_used * v_base, 0));
  return query select v_amount > 0, case when v_amount > 0 then 'ok' else 'nothing_paid' end, v_used, e.sessions_total, v_amount, v_paid;
end;
$$;
revoke all on function public.refund_quote(uuid) from public, anon;
grant execute on function public.refund_quote(uuid) to authenticated;

-- Hoàn phí: ghi chi "Hoàn tiền" vào sổ và cho đăng ký nghỉ (các buổi sau không trừ, không chia tiền nữa).
create or replace function public.refund_enrollment(p_enrollment uuid, p_note text default null)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.enrollments;
  q record;
  v_name text;
begin
  select * into e from public.enrollments where id = p_enrollment for update;
  select * into q from public.refund_quote(p_enrollment);
  if not q.allowed then
    raise exception 'refund_not_allowed' using errcode = 'P0001', detail = q.reason;
  end if;
  select full_name into v_name from public.students where id = e.student_id;
  insert into public.ledger (coach_id, kind, category, amount, description, student_id, class_id, recorded_by)
  values (e.coach_id, 'chi', 'hoan-tien', q.amount,
    left('Hoàn phí · ' || coalesce(v_name, 'học viên') || coalesce(' · ' || nullif(trim(p_note), ''), ''), 200),
    e.student_id, e.class_id, (select auth.uid()));
  update public.enrollments set status = 'nghi' where id = e.id;
  return q.amount;
end;
$$;
revoke all on function public.refund_enrollment(uuid, text) from public, anon;
grant execute on function public.refund_enrollment(uuid, text) to authenticated;

-- ---------------------------------------------------------------- 5. chia nhu cầu xoay vòng
-- Nhu cầu mới chưa có người phụ trách: giao cho sale được giao ít gần đây nhất (chưa giao bao giờ thì trước).
create or replace function public.assign_lead_round_robin()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mode text;
  v_sale uuid;
begin
  if new.assigned_to is not null then
    return new;
  end if;
  select c.settings -> 'lead_assign' ->> 'mode' into v_mode from public.coaches c where c.id = new.coach_id;
  if coalesce(v_mode, 'coach-giao') <> 'xoay-vong' then
    return new;
  end if;
  select m.user_id into v_sale
    from public.coach_members m
    where m.coach_id = new.coach_id and 'sale' = any (m.roles)
    order by (select max(l.created_at) from public.leads l where l.coach_id = new.coach_id and l.assigned_to = m.user_id) nulls first, m.created_at
    limit 1;
  new.assigned_to := v_sale;
  return new;
end;
$$;
drop trigger if exists assign_lead_round_robin on public.leads;
create trigger assign_lead_round_robin before insert on public.leads
  for each row execute function public.assign_lead_round_robin();
