-- Giáo án nhiều phiên bản (chủ sản phẩm, 03/12/2026): mỗi khoá học có nhiều giáo án theo
--   • số buổi (10 / 20 / 30 buổi — nội dung khác nhau),
--   • thời lượng mỗi buổi (giáo án gốc 120 phút; 60 / 90 phút nội dung ít hơn),
--   • đối tượng học viên (chưa chơi thể thao / đã chơi thể thao / có năng khiếu / khác).
-- Giáo án mẫu: chưa chơi thể thao, 120 phút. courses.curriculum cũ vẫn giữ (trang công khai đọc), và được
-- chép thành một giáo án đầu tiên của khoá. Chạy lại nhiều lần cũng không sao.
create table if not exists public.course_plans (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  sessions int not null check (sessions between 1 and 60),
  minutes int not null default 120 check (minutes in (60, 90, 120)),
  audience text not null default 'moi' check (audience in ('moi', 'the-thao', 'nang-khieu', 'khac')),
  note text check (note is null or char_length(note) <= 200),
  lessons jsonb not null default '[]' check (jsonb_typeof(lessons) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (course_id, sessions, minutes, audience)
);
create index if not exists course_plans_course on public.course_plans (coach_id, course_id);
drop trigger if exists course_plans_touch on public.course_plans;
create trigger course_plans_touch before update on public.course_plans
  for each row execute function public.touch_updated_at();

alter table public.course_plans enable row level security;
drop policy if exists "Đội ngũ xem giáo án" on public.course_plans;
create policy "Đội ngũ xem giáo án" on public.course_plans
  for select to authenticated using (public.is_coach_member(coach_id));
drop policy if exists "Quản lý đào tạo sửa giáo án" on public.course_plans;
create policy "Quản lý đào tạo sửa giáo án" on public.course_plans
  for all to authenticated
  using (public.has_any_role(coach_id, array['chu', 'quan-ly']))
  with check (public.has_any_role(coach_id, array['chu', 'quan-ly']));
grant select, insert, update, delete on public.course_plans to authenticated;

-- Giáo án đang có của từng khoá → giáo án đầu tiên (người mới, 120 phút; xếp vào 10 / 20 / 30 buổi theo số dòng).
insert into public.course_plans (coach_id, course_id, sessions, minutes, audience, lessons)
select c.coach_id, c.id,
  case when jsonb_array_length(c.curriculum) <= 10 then 10 when jsonb_array_length(c.curriculum) <= 20 then 20 else 30 end,
  120, 'moi', c.curriculum
from public.courses c
where jsonb_array_length(c.curriculum) between 1 and 60
on conflict (course_id, sessions, minutes, audience) do nothing;
