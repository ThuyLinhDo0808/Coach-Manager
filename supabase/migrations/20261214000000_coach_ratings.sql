-- Tổng quan khu Quản lý (chủ sản phẩm, 02/12/2026): "HLV được yêu thích nhất tháng" theo số sao học viên chấm,
-- và "Sinh nhật đội ngũ". Thêm:
-- 1) coach_ratings: học viên chấm 1–5 sao cho buổi đã học (có mặt), gắn với người dạy buổi đó.
--    Học viên ghi qua rate_session() (khu học viên, Lịch học › Lịch sử); quản lý đào tạo + cổ đông đọc.
-- 2) coach_members.birth_date: mỗi thành viên đội ngũ tự điền ngày sinh (trang Thêm) qua set_my_birth_date().

create table if not exists public.coach_ratings (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  session_id uuid not null references public.class_sessions (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  staff_user_id uuid references auth.users (id) on delete set null,
  stars int not null check (stars between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, student_id)
);
create index if not exists coach_ratings_coach on public.coach_ratings (coach_id, created_at desc);
alter table public.coach_ratings enable row level security;
revoke all on public.coach_ratings from anon;
drop policy if exists "Quản lý xem đánh giá coach" on public.coach_ratings;
create policy "Quản lý xem đánh giá coach" on public.coach_ratings
  for select to authenticated
  using (public.has_any_role(coach_id, array['chu', 'quan-ly', 'co-dong']) or staff_user_id = (select auth.uid()));

-- Học viên chấm sao một buổi đã học (phải có mặt, buổi đã kết thúc); chấm lại thì ghi đè.
create or replace function public.rate_session(p_session uuid, p_stars int, p_comment text)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  cs public.class_sessions;
  v_student uuid;
  v_teacher uuid;
begin
  if p_stars is null or p_stars < 1 or p_stars > 5 then
    raise exception 'bad_stars' using errcode = 'P0001';
  end if;
  select * into cs from public.class_sessions where id = p_session;
  if cs.id is null then
    raise exception 'session_not_found' using errcode = 'P0002';
  end if;
  v_student := public.chat_my_student(cs.coach_id);
  if v_student is null then
    raise exception 'not_student' using errcode = '42501';
  end if;
  if cs.ends_at > now() or not exists (
    select 1 from public.attendance a where a.session_id = cs.id and a.student_id = v_student and a.status = 'co-mat'
  ) then
    raise exception 'not_attended' using errcode = 'P0001';
  end if;
  v_teacher := coalesce(cs.teacher_id, (select c.main_coach_id from public.classes c where c.id = cs.class_id));
  insert into public.coach_ratings (coach_id, session_id, student_id, staff_user_id, stars, comment)
  values (cs.coach_id, cs.id, v_student, v_teacher, p_stars, nullif(left(trim(coalesce(p_comment, '')), 500), ''))
  on conflict (session_id, student_id) do update
    set stars = excluded.stars, comment = excluded.comment, staff_user_id = excluded.staff_user_id, updated_at = now();
  return p_stars;
end;
$$;

-- Sao học viên đã chấm (để hiện lại ở Lịch sử).
create or replace function public.my_ratings()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('session_id', r.session_id, 'stars', r.stars, 'comment', r.comment)), '[]'::jsonb)
  from public.coach_ratings r
  join public.students s on s.id = r.student_id
  where public.nz_uid() is not null and s.nz_user_id = public.nz_uid();
$$;

-- Ngày sinh thành viên đội ngũ (tự điền).
alter table public.coach_members add column if not exists birth_date date;

create or replace function public.set_my_birth_date(p_coach uuid, p_date date)
returns date
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_date is not null and (p_date > current_date or p_date < date '1930-01-01') then
    raise exception 'bad_date' using errcode = 'P0001';
  end if;
  update public.coach_members set birth_date = p_date where coach_id = p_coach and user_id = (select auth.uid());
  if not found then
    raise exception 'not_member' using errcode = '42501';
  end if;
  return p_date;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.rate_session(uuid, int, text)', 'public.my_ratings()', 'public.set_my_birth_date(uuid, date)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
