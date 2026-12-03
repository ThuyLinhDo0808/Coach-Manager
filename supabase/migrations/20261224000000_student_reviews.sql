-- Đánh giá của học viên (chủ sản phẩm, 03/12/2026): học viên tự đánh giá ở khu học viên (Khoá học › Khoá của tôi),
-- trung tâm chỉ xem / tổng hợp (Quản lý › Học viên › Đánh giá), không tự thêm đánh giá.
-- Mỗi đăng ký (khoá / gói) một đánh giá: chất lượng sân, coach, khoá học (1–5 sao) + nhận xét + góp ý cho trung tâm.
-- Trung tâm có thể đưa phần nhận xét lên trang công khai: chép thành một dòng bảng `reviews` (trang Academy đọc bảng đó,
-- nên bảng `reviews` không đổi gì). Chạy lại nhiều lần cũng không sao.

create table if not exists public.student_reviews (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  enrollment_id uuid not null unique references public.enrollments (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  class_id uuid references public.classes (id) on delete set null,
  course_id uuid references public.courses (id) on delete set null,
  venue_id uuid references public.venues (id) on delete set null,
  staff_user_id uuid references auth.users (id) on delete set null,
  venue_stars int check (venue_stars between 1 and 5),
  coach_stars int check (coach_stars between 1 and 5),
  course_stars int check (course_stars between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 1000),
  feedback text check (feedback is null or char_length(feedback) <= 1000),
  -- Dòng `reviews` đã đăng lên trang công khai từ đánh giá này (nếu có).
  review_id uuid references public.reviews (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (coalesce(venue_stars, coach_stars, course_stars) is not null or comment is not null or feedback is not null)
);
create index if not exists student_reviews_coach on public.student_reviews (coach_id, created_at desc);
alter table public.student_reviews enable row level security;
revoke all on public.student_reviews from anon;

drop policy if exists "Quản lý xem đánh giá học viên" on public.student_reviews;
create policy "Quản lý xem đánh giá học viên" on public.student_reviews
  for select to authenticated
  using (public.has_any_role(coach_id, array['chu', 'quan-ly', 'co-dong']));
-- Chỉ được ghi cột review_id (đăng / gỡ khỏi trang công khai); nội dung do học viên viết qua hàm bên dưới.
drop policy if exists "Quản lý đăng đánh giá học viên" on public.student_reviews;
create policy "Quản lý đăng đánh giá học viên" on public.student_reviews
  for update to authenticated
  using (public.has_any_role(coach_id, array['chu', 'quan-ly']))
  with check (public.has_any_role(coach_id, array['chu', 'quan-ly']));
revoke update on public.student_reviews from authenticated;
grant select on public.student_reviews to authenticated;
grant update (review_id) on public.student_reviews to authenticated;

-- Học viên gửi / sửa đánh giá cho một đăng ký của mình (phải học ít nhất một buổi).
create or replace function public.submit_student_review(
  p_enrollment uuid, p_venue int, p_coach int, p_course int, p_comment text, p_feedback text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.enrollments;
  cl public.classes;
  v_id uuid;
  v_comment text := nullif(left(trim(coalesce(p_comment, '')), 1000), '');
  v_feedback text := nullif(left(trim(coalesce(p_feedback, '')), 1000), '');
begin
  if (p_venue is not null and (p_venue < 1 or p_venue > 5)) or (p_coach is not null and (p_coach < 1 or p_coach > 5))
     or (p_course is not null and (p_course < 1 or p_course > 5)) then
    raise exception 'bad_stars' using errcode = 'P0001';
  end if;
  if coalesce(p_venue, p_coach, p_course) is null and v_comment is null and v_feedback is null then
    raise exception 'empty_review' using errcode = 'P0001';
  end if;
  select * into e from public.enrollments where id = p_enrollment;
  if e.id is null or public.chat_my_student(e.coach_id) is distinct from e.student_id then
    raise exception 'not_student' using errcode = '42501';
  end if;
  if public.enrollment_used(e.id) < 1 then
    raise exception 'not_attended' using errcode = 'P0001';
  end if;
  select * into cl from public.classes where id = e.class_id;
  insert into public.student_reviews (coach_id, enrollment_id, student_id, class_id, course_id, venue_id, staff_user_id,
    venue_stars, coach_stars, course_stars, comment, feedback)
  values (e.coach_id, e.id, e.student_id, cl.id, cl.course_id, cl.venue_id, cl.main_coach_id,
    p_venue, p_coach, p_course, v_comment, v_feedback)
  on conflict (enrollment_id) do update
    set venue_stars = excluded.venue_stars, coach_stars = excluded.coach_stars, course_stars = excluded.course_stars,
        comment = excluded.comment, feedback = excluded.feedback, updated_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

-- Đánh giá học viên đã gửi (để hiện lại ở khu học viên).
create or replace function public.my_student_reviews()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'enrollment_id', r.enrollment_id, 'venue_stars', r.venue_stars, 'coach_stars', r.coach_stars,
    'course_stars', r.course_stars, 'comment', r.comment, 'feedback', r.feedback, 'updated_at', r.updated_at
  )), '[]'::jsonb)
  from public.student_reviews r
  join public.students s on s.id = r.student_id
  where public.nz_uid() is not null and s.nz_user_id = public.nz_uid();
$$;

do $$
declare f text;
begin
  foreach f in array array['public.submit_student_review(uuid, int, int, int, text, text)', 'public.my_student_reviews()'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
