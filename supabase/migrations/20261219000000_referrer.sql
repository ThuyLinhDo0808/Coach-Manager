-- Người giới thiệu học viên (chủ sản phẩm, 02/12/2026) + trạng thái "Bảo lưu".
--   • Người giới thiệu (không phải người chốt) nhận 2% học phí mỗi buổi; phần của Saler (người chốt) giảm đi đúng 2%
--     (10% → 8%). Không có người giới thiệu thì Saler nhận đủ. Bút toán của người giới thiệu ghi loại 'sale'
--     (cùng nhóm hoa hồng), tên người giới thiệu — không cần thêm loại bên nhận mới cho chốt tháng / báo cáo.
--   • Người giới thiệu là thành viên đội (referrer_id) hoặc chỉ ghi tên (referrer_name, ví dụ học viên cũ).
--     Lưu ở học viên (mặc định cho lớp sau) và ở từng đăng ký (dùng khi chia tiền).
--   • students.status thêm 'bao-luu' (Bảo lưu); 'da-hoc' hiển thị là "Đã tốt nghiệp".
-- Chạy lại nhiều lần cũng không sao.
alter table public.students add column if not exists referrer_id uuid;
alter table public.students add column if not exists referrer_name text check (referrer_name is null or char_length(referrer_name) <= 80);
alter table public.enrollments add column if not exists referrer_id uuid;
alter table public.enrollments add column if not exists referrer_name text check (referrer_name is null or char_length(referrer_name) <= 80);

alter table public.students drop constraint if exists students_status_check;
alter table public.students add constraint students_status_check check (status in ('dang-hoc', 'da-hoc', 'bao-luu', 'da-nghi'));

-- Phần người giới thiệu (phần vạn).
create or replace function public.referrer_bp()
returns int
language sql
immutable
set search_path = ''
as $$ select 200 $$;

-- Chia tiền theo buổi: như bản 20261218000000_class_pricing.sql, thêm người giới thiệu.
create or replace function public.regen_session_split(p_session uuid)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.class_sessions;
  v_day date;
  v_month text;
  v_rule public.split_rules;
  v_teacher_name text;
  v_count int := 0;
  r record;
  v_base int;
  v_parts jsonb;
  v_sum int;
  sh jsonb;
  v_amt int;
  v_ref_bp int;
begin
  select * into s from public.class_sessions where id = p_session;
  if s.id is null then
    return 0;
  end if;
  v_day := (s.starts_at at time zone 'Asia/Ho_Chi_Minh')::date;
  v_month := to_char(v_day, 'YYYY-MM');
  if public.month_closed(s.coach_id, v_month) then
    return 0;
  end if;
  delete from public.split_entries where session_id = p_session;
  if s.status = 'huy' or s.kind = 'hoc-thu' or s.is_free then
    return 0;
  end if;

  select * into v_rule from public.split_rules
    where coach_id = s.coach_id and effective_from <= v_day
    order by effective_from desc limit 1;
  if v_rule.id is null then
    return 0;
  end if;
  select display_name into v_teacher_name from public.coach_members where coach_id = s.coach_id and user_id = s.teacher_id;

  for r in
    select a.student_id, e.id as enrollment_id, e.closer_id, e.price, e.sessions_total, e.price_per_session,
      (select display_name from public.coach_members m where m.coach_id = s.coach_id and m.user_id = e.closer_id) as closer_name,
      e.referrer_id,
      coalesce((select display_name from public.coach_members m where m.coach_id = s.coach_id and m.user_id = e.referrer_id), nullif(trim(e.referrer_name), '')) as referrer_name
    from public.attendance a
    -- Học viên của lớp, hoặc học viên học bù (điểm danh gắn đăng ký gốc qua makeups).
    join public.enrollments e on e.student_id = a.student_id
      and (e.id = a.enrollment_id or (a.enrollment_id is null and e.class_id = s.class_id))
    where a.session_id = p_session and a.status = any (public.deducted_statuses(s.coach_id))
  loop
    v_base := coalesce(nullif(r.price_per_session, 0), case when r.sessions_total > 0 then r.price / r.sessions_total end);
    if v_base is null or v_base <= 0 then
      continue;
    end if;
    v_sum := 0;
    -- Có người giới thiệu: người giới thiệu nhận 2%, Saler còn (tỉ lệ sale − 2%).
    v_ref_bp := case when r.referrer_id is not null or r.referrer_name is not null then least(public.referrer_bp(), v_rule.sale_bp) else 0 end;
    if v_ref_bp > 0 then
      v_amt := v_base::bigint * v_ref_bp / 10000;
      v_sum := v_sum + v_amt;
      insert into public.split_entries (coach_id, session_id, student_id, enrollment_id, entry_date, month, rule_id, base_amount, party_kind, party_user_id, party_name, amount)
      values (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'sale', r.referrer_id, coalesce(r.referrer_name, 'Người giới thiệu'), v_amt);
    end if;
    -- sale, coach, dự phòng, phát triển, cổ đông: làm tròn xuống; vận hành nhận phần còn lại.
    insert into public.split_entries (coach_id, session_id, student_id, enrollment_id, entry_date, month, rule_id, base_amount, party_kind, party_user_id, party_name, amount)
    values
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'sale', r.closer_id, coalesce(r.closer_name, case when r.closer_id is null then 'Chưa có người chốt' end), v_base::bigint * (v_rule.sale_bp - v_ref_bp) / 10000),
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'coach', s.teacher_id, coalesce(v_teacher_name, case when s.teacher_id is null then 'Chưa có người dạy' end), v_base::bigint * v_rule.coach_bp / 10000),
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'quy-du-phong', null, null, v_base::bigint * v_rule.reserve_bp / 10000),
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'quy-phat-trien', null, null, v_base::bigint * v_rule.dev_bp / 10000);
    v_sum := v_sum + v_base::bigint * (v_rule.sale_bp - v_ref_bp) / 10000 + v_base::bigint * v_rule.coach_bp / 10000 + v_base::bigint * v_rule.reserve_bp / 10000 + v_base::bigint * v_rule.dev_bp / 10000;
    for sh in select * from jsonb_array_elements(v_rule.shareholders)
    loop
      v_amt := v_base::bigint * (sh ->> 'bp')::int / 10000;
      v_sum := v_sum + v_amt;
      insert into public.split_entries (coach_id, session_id, student_id, enrollment_id, entry_date, month, rule_id, base_amount, party_kind, party_user_id, party_name, amount)
      values (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'co-dong', nullif(sh ->> 'user_id', '')::uuid, sh ->> 'name', v_amt);
    end loop;
    insert into public.split_entries (coach_id, session_id, student_id, enrollment_id, entry_date, month, rule_id, base_amount, party_kind, party_user_id, party_name, amount)
    values (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'quy-van-hanh', null, null, v_base - v_sum);
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

revoke all on function public.regen_session_split(uuid) from public, anon, authenticated;

-- Đổi người giới thiệu của một đăng ký cũng tính lại.
create or replace function public.split_on_enrollment()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  if new.price is distinct from old.price or new.sessions_total is distinct from old.sessions_total
     or new.price_per_session is distinct from old.price_per_session or new.closer_id is distinct from old.closer_id
     or new.referrer_id is distinct from old.referrer_id or new.referrer_name is distinct from old.referrer_name then
    for r in
      select distinct a.session_id from public.attendance a join public.class_sessions s on s.id = a.session_id
      where (s.class_id = new.class_id or a.enrollment_id = new.id) and a.student_id = new.student_id
    loop
      perform public.regen_session_split(r.session_id);
    end loop;
  end if;
  return null;
end;
$$;
