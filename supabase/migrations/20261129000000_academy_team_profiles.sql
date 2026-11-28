-- Web của trung tâm (NexusZone Academy): hồ sơ công khai của từng coach trong đội.
-- Bảng coaches từ nay là hồ sơ TRUNG TÂM (tên, logo, giới thiệu, số liệu, liên hệ);
-- hồ sơ cá nhân của coach (ảnh, DUPR, giới thiệu, phong cách…) nằm ở team_profiles.
-- Lần đầu chạy: hồ sơ cũ trong coaches được chép thành hồ sơ "Coach trưởng" (không xoá gì ở coaches).
-- Chạy lại nhiều lần cũng không sao.

create table if not exists public.team_profiles (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  -- Tài khoản thành viên tương ứng (không bắt buộc: có coach chưa có tài khoản).
  user_id uuid references auth.users (id) on delete set null,
  slug text not null check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  display_name text not null check (length(trim(display_name)) between 2 and 60),
  title text, -- ví dụ "Coach trưởng", "Coach", "Trợ giảng"
  tagline text,
  bio text,
  avatar_url text,
  birth_year int check (birth_year between 1940 and 2020),
  show_age boolean not null default true,
  gender text check (gender in ('nam', 'nu', 'khac')),
  area text,
  dupr numeric(4, 2) check (dupr between 1 and 8),
  stat_hours text not null default '',
  stat_students text not null default '',
  stat_courses text not null default '',
  stat_years text not null default '',
  teaching_style text[] not null default '{}',
  strengths jsonb not null default '[]',
  experience jsonb not null default '[]',
  is_head boolean not null default false,
  is_public boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (coach_id, slug)
);
create index if not exists team_profiles_coach on public.team_profiles (coach_id, sort);
-- Mỗi trung tâm tối đa một Coach trưởng.
create unique index if not exists team_profiles_one_head on public.team_profiles (coach_id) where is_head;

alter table public.team_profiles enable row level security;
drop policy if exists "Xem hồ sơ coach công khai" on public.team_profiles;
drop policy if exists "Team Leader sửa hồ sơ coach" on public.team_profiles;
create policy "Xem hồ sơ coach công khai" on public.team_profiles for select to anon, authenticated
  using (is_public or public.is_coach_member(coach_id));
create policy "Team Leader sửa hồ sơ coach" on public.team_profiles for all to authenticated
  using (public.has_any_role(coach_id, array['chu'])) with check (public.has_any_role(coach_id, array['chu']));
grant select on public.team_profiles to anon, authenticated;
grant insert, update, delete on public.team_profiles to authenticated;

-- Chép hồ sơ hiện tại của mỗi trung tâm (chưa có hồ sơ coach nào) thành Coach trưởng.
insert into public.team_profiles (
  coach_id, user_id, slug, display_name, title, tagline, bio, avatar_url, birth_year, show_age, gender, area, dupr,
  stat_hours, stat_students, stat_courses, stat_years, teaching_style, strengths, experience, is_head, is_public, sort
)
select c.id,
  (select m.user_id from public.coach_members m where m.coach_id = c.id and m.role = 'owner' order by m.created_at limit 1),
  c.slug, c.display_name, 'Coach trưởng', c.tagline, c.bio, c.avatar_url, c.birth_year, c.show_age, c.gender, c.area, c.dupr,
  coalesce(c.stat_hours, ''), coalesce(c.stat_students, ''), coalesce(c.stat_courses, ''), coalesce(c.stat_years, ''),
  coalesce(c.teaching_style, '{}'), coalesce(c.strengths, '[]'), coalesce(c.experience, '[]'), true, true, 0
from public.coaches c
where not exists (select 1 from public.team_profiles t where t.coach_id = c.id);
