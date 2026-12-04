-- Khung giờ dạy của coach (04/12/2026, chủ sản phẩm): Lịch dạy dạng lưới coach × giờ trong ngày.
--   * Đỏ = buổi coach đang dạy (class_sessions), xám = coach khoá lịch, trắng = trống.
--   * Coach tự khai báo khung giờ nhận dạy hằng tuần (coach_hours); ngoài khung đó là khoá lịch (xám).
--     Coach chưa khai báo khung nào thì coi như trống cả ngày (giả định — chờ chủ sản phẩm xác nhận).
--   * Coach khoá thêm theo ngày cụ thể (coach_blocks: nghỉ cả ngày hoặc một khoảng giờ).
--   * Tạo khoá học chỉ cho chọn coach trống ở mọi buổi của khoá.
-- Coach sửa của mình; Quản lý đào tạo xem và sửa của mọi coach; sale xem (để xếp lớp).

create table if not exists public.coach_hours (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  weekday int not null check (weekday between 1 and 7),
  start_time time not null,
  end_time time not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);
create index if not exists coach_hours_coach_idx on public.coach_hours (coach_id);
create index if not exists coach_hours_user_idx on public.coach_hours (user_id);
comment on table public.coach_hours is 'Khung giờ nhận dạy hằng tuần của từng coach (user_id). Ngoài các khung này là khoá lịch trên Lịch dạy. Không có dòng nào = trống cả ngày.';
comment on column public.coach_hours.coach_id is 'Trung tâm.';
comment on column public.coach_hours.user_id is 'Coach khai báo.';
comment on column public.coach_hours.weekday is '1 = Thứ 2 … 7 = Chủ nhật.';
comment on column public.coach_hours.start_time is 'Giờ bắt đầu nhận dạy (giờ Việt Nam).';
comment on column public.coach_hours.end_time is 'Giờ kết thúc nhận dạy (giờ Việt Nam).';

create table if not exists public.coach_blocks (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  start_time time,
  end_time time,
  note text check (note is null or char_length(note) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((start_time is null and end_time is null) or (start_time is not null and end_time is not null and end_time > start_time))
);
create index if not exists coach_blocks_coach_day_idx on public.coach_blocks (coach_id, day);
create index if not exists coach_blocks_user_idx on public.coach_blocks (user_id);
comment on table public.coach_blocks is 'Coach khoá lịch theo ngày cụ thể (nghỉ, bận việc riêng). Giờ trống = khoá cả ngày.';
comment on column public.coach_blocks.coach_id is 'Trung tâm.';
comment on column public.coach_blocks.user_id is 'Coach khoá lịch.';
comment on column public.coach_blocks.day is 'Ngày khoá (giờ Việt Nam).';
comment on column public.coach_blocks.start_time is 'Khoá từ giờ (trống = cả ngày).';
comment on column public.coach_blocks.end_time is 'Khoá đến giờ (trống = cả ngày).';
comment on column public.coach_blocks.note is 'Lý do (chỉ đội ngũ thấy).';

drop trigger if exists coach_hours_touch on public.coach_hours;
create trigger coach_hours_touch before update on public.coach_hours for each row execute function public.touch_updated_at();
drop trigger if exists coach_blocks_touch on public.coach_blocks;
create trigger coach_blocks_touch before update on public.coach_blocks for each row execute function public.touch_updated_at();

alter table public.coach_hours enable row level security;
alter table public.coach_blocks enable row level security;

drop policy if exists "Xem khung giờ dạy" on public.coach_hours;
create policy "Xem khung giờ dạy" on public.coach_hours for select to authenticated
  using ((user_id = auth.uid() and public.is_coach_member(coach_id)) or public.has_any_role(coach_id, array['chu', 'quan-ly', 'sale']));
drop policy if exists "Sửa khung giờ dạy" on public.coach_hours;
create policy "Sửa khung giờ dạy" on public.coach_hours for all to authenticated
  using ((user_id = auth.uid() and public.is_coach_member(coach_id)) or public.has_any_role(coach_id, array['chu', 'quan-ly']))
  with check ((user_id = auth.uid() and public.is_coach_member(coach_id)) or public.has_any_role(coach_id, array['chu', 'quan-ly']));

drop policy if exists "Xem khoá lịch" on public.coach_blocks;
create policy "Xem khoá lịch" on public.coach_blocks for select to authenticated
  using ((user_id = auth.uid() and public.is_coach_member(coach_id)) or public.has_any_role(coach_id, array['chu', 'quan-ly', 'sale']));
drop policy if exists "Sửa khoá lịch" on public.coach_blocks;
create policy "Sửa khoá lịch" on public.coach_blocks for all to authenticated
  using ((user_id = auth.uid() and public.is_coach_member(coach_id)) or public.has_any_role(coach_id, array['chu', 'quan-ly']))
  with check ((user_id = auth.uid() and public.is_coach_member(coach_id)) or public.has_any_role(coach_id, array['chu', 'quan-ly']));

grant select, insert, update, delete on public.coach_hours, public.coach_blocks to authenticated;
