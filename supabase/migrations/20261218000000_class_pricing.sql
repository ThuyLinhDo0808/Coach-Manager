-- Tạo lịch dạy có học phí (chủ sản phẩm, 02/12/2026): lớp tạo sau khi đã chốt với học viên, nên lưu luôn học phí.
--   • classes: học phí / buổi / học viên (theo Giá dạy), thời lượng buổi, số buổi tính phí, ưu đãi (giảm % hoặc tặng buổi),
--     có gồm tiền sân không và tiền sân mỗi học viên. classes.price vẫn là học phí cả khoá sau ưu đãi (chưa gồm tiền sân).
--   • class_sessions.is_free: buổi tặng — coach dạy miễn phí, học viên chỉ trả tiền sân; không đem chia tiền.
-- Bảng Giá dạy nằm trong coaches.settings.teach_prices (web sửa ở Cài đặt → Giá dạy).
-- Chạy lại nhiều lần cũng không sao.
alter table public.classes add column if not exists price_per_session int check (price_per_session is null or price_per_session >= 0);
alter table public.classes add column if not exists minutes_per_session int check (minutes_per_session is null or minutes_per_session between 15 and 600);
alter table public.classes add column if not exists paid_sessions int check (paid_sessions is null or paid_sessions between 0 and 200);
alter table public.classes add column if not exists discount_pct numeric(5, 2) not null default 0 check (discount_pct between 0 and 100);
alter table public.classes add column if not exists free_sessions int not null default 0 check (free_sessions between 0 and 50);
alter table public.classes add column if not exists include_court boolean not null default false;
alter table public.classes add column if not exists court_fee int check (court_fee is null or court_fee >= 0);

alter table public.class_sessions add column if not exists is_free boolean not null default false;

-- Chia tiền theo buổi: như bản 20261202000000_makeup_sessions.sql, thêm: buổi tặng không chia.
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
      (select display_name from public.coach_members m where m.coach_id = s.coach_id and m.user_id = e.closer_id) as closer_name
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
    -- sale, coach, dự phòng, phát triển, cổ đông: làm tròn xuống; vận hành nhận phần còn lại.
    insert into public.split_entries (coach_id, session_id, student_id, enrollment_id, entry_date, month, rule_id, base_amount, party_kind, party_user_id, party_name, amount)
    values
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'sale', r.closer_id, coalesce(r.closer_name, case when r.closer_id is null then 'Chưa có người chốt' end), v_base::bigint * v_rule.sale_bp / 10000),
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'coach', s.teacher_id, coalesce(v_teacher_name, case when s.teacher_id is null then 'Chưa có người dạy' end), v_base::bigint * v_rule.coach_bp / 10000),
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'quy-du-phong', null, null, v_base::bigint * v_rule.reserve_bp / 10000),
      (s.coach_id, p_session, r.student_id, r.enrollment_id, v_day, v_month, v_rule.id, v_base, 'quy-phat-trien', null, null, v_base::bigint * v_rule.dev_bp / 10000);
    v_sum := v_base::bigint * v_rule.sale_bp / 10000 + v_base::bigint * v_rule.coach_bp / 10000 + v_base::bigint * v_rule.reserve_bp / 10000 + v_base::bigint * v_rule.dev_bp / 10000;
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

-- Đổi buổi thường ↔ buổi tặng cũng tính lại.
create or replace function public.split_on_session()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status or new.teacher_id is distinct from old.teacher_id
     or new.starts_at <> old.starts_at or new.ends_at <> old.ends_at or new.class_id is distinct from old.class_id
     or new.is_free is distinct from old.is_free then
    perform public.regen_session_split(new.id);
  end if;
  return null;
end;
$$;
