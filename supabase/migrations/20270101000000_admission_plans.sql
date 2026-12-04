-- Lịch tuyển sinh (chủ sản phẩm, 04/12/2026): Quản lý đào tạo soạn thông báo tuyển sinh từng đợt
-- ("Tháng 12 NexusZone dự kiến tuyển sinh các khoá sau…"): bảng lịch (ngày, giờ, khoá, size lớp, sân, coach),
-- dòng học phí / hotline phòng tuyển sinh, ảnh tuyển sinh. Soạn dạng nháp, bấm Đăng thì hiện ở mục Tuyển sinh
-- của academy.nexuszone.vn (máy chủ NexusZone đọc bằng khoá công khai, chỉ thấy bản đã đăng).
-- Dòng lịch lưu chữ hiển thị (tên khoá, sân, coach) để trang công khai không cần đọc bảng khác.
create table if not exists public.admission_plans (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references public.coaches (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  month text not null check (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  sport text not null default 'pickleball' check (sport in ('pickleball', 'badminton', 'table_tennis', 'tennis', 'football', 'volleyball', 'basketball', 'padel')),
  intro text check (intro is null or char_length(intro) <= 1000),
  fee_note text check (fee_note is null or char_length(fee_note) <= 300),
  hotline text check (hotline is null or char_length(hotline) <= 30),
  image_url text check (image_url is null or image_url ~ '^https://'),
  rows jsonb not null default '[]' check (jsonb_typeof(rows) = 'array' and jsonb_array_length(rows) <= 60),
  status text not null default 'nhap' check (status in ('nhap', 'da-dang')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists admission_plans_coach on public.admission_plans (coach_id, month desc);
drop trigger if exists admission_plans_touch on public.admission_plans;
create trigger admission_plans_touch before update on public.admission_plans
  for each row execute function public.touch_updated_at();

comment on table public.admission_plans is 'mảng: academy · nhạy cảm: công khai (bản đã đăng) · giữ: lâu dài — lịch tuyển sinh từng đợt, đăng lên mục Tuyển sinh của academy.nexuszone.vn';
comment on column public.admission_plans.coach_id is 'Trung tâm';
comment on column public.admission_plans.title is 'Tiêu đề, ví dụ "Tháng 12/2026 NexusZone dự kiến tuyển sinh các khoá sau"';
comment on column public.admission_plans.month is 'Tháng tuyển sinh, dạng YYYY-MM';
comment on column public.admission_plans.sport is 'Mã môn (như NexusZone Play), mặc định pickleball';
comment on column public.admission_plans.intro is 'Đoạn giới thiệu ngắn dưới tiêu đề';
comment on column public.admission_plans.fee_note is 'Dòng học phí, ví dụ "Học phí: inbox hotline phòng tuyển sinh"';
comment on column public.admission_plans.hotline is 'Số hotline phòng tuyển sinh';
comment on column public.admission_plans.image_url is 'Ảnh tuyển sinh (kho anh-cong-khai)';
comment on column public.admission_plans.rows is 'Bảng lịch: [{date YYYY-MM-DD, start HH:MM, end HH:MM, course, size, venue, coach}]';
comment on column public.admission_plans.status is 'nhap = nháp (chỉ đội ngũ thấy), da-dang = đã đăng lên trang chính';
comment on column public.admission_plans.published_at is 'Lần đăng đầu tiên';

alter table public.admission_plans enable row level security;
drop policy if exists "Xem lịch tuyển sinh đã đăng" on public.admission_plans;
create policy "Xem lịch tuyển sinh đã đăng" on public.admission_plans
  for select to anon, authenticated
  using (status = 'da-dang' or public.is_coach_member(coach_id));
drop policy if exists "Quản lý đào tạo sửa lịch tuyển sinh" on public.admission_plans;
create policy "Quản lý đào tạo sửa lịch tuyển sinh" on public.admission_plans
  for all to authenticated
  using (public.has_any_role(coach_id, array['chu', 'quan-ly']))
  with check (public.has_any_role(coach_id, array['chu', 'quan-ly']));
grant select on public.admission_plans to anon;
grant select, insert, update, delete on public.admission_plans to authenticated;
