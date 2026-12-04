-- KHÔNG CHẠY FILE NÀY: database đã gộp vào Play (khu academy). Bản dùng thật: repo pickleball-manager,
-- supabase/migrations/20271205100000_academy_team_profile_self.sql (đổi public. → academy.).
-- Hồ sơ công khai của coach do chính coach sửa (05/12/2026, chủ sản phẩm):
--   * Coach / trợ giảng tạo và sửa hồ sơ của mình (team_profiles.user_id = tài khoản đang đăng nhập) ở khu Coach › Hồ sơ của tôi.
--   * Quản lý đào tạo chỉ XEM hồ sơ coach (không thêm, sửa, xoá) — bỏ quyền sửa mọi hồ sơ của vai trò 'chu'.
--   * Coach không tự đổi được: trung tâm, tài khoản gắn, đường dẫn (slug), dấu Coach trưởng, thứ tự hiện.
--   * Máy chủ / SQL editor (không có auth.uid()) vẫn sửa được mọi cột như trước.

drop policy if exists "Team Leader sửa hồ sơ coach" on public.team_profiles;
drop policy if exists "Coach thêm hồ sơ của mình" on public.team_profiles;
drop policy if exists "Coach sửa hồ sơ của mình" on public.team_profiles;
create policy "Coach thêm hồ sơ của mình" on public.team_profiles for insert to authenticated
  with check (user_id = auth.uid() and public.is_coach_member(coach_id) and not is_head);
create policy "Coach sửa hồ sơ của mình" on public.team_profiles for update to authenticated
  using (user_id = auth.uid() and public.is_coach_member(coach_id))
  with check (user_id = auth.uid() and public.is_coach_member(coach_id));

-- Giữ các cột do trung tâm quyết định khi người dùng web sửa hồ sơ của mình.
create or replace function public.team_profiles_guard() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.is_head := false;
    return new;
  end if;
  new.coach_id := old.coach_id;
  new.user_id := old.user_id;
  new.slug := old.slug;
  new.is_head := old.is_head;
  new.sort := old.sort;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists team_profiles_guard on public.team_profiles;
create trigger team_profiles_guard before insert or update on public.team_profiles
  for each row execute function public.team_profiles_guard();

-- Web tìm hồ sơ của coach theo user_id.
create index if not exists team_profiles_user_idx on public.team_profiles (user_id);

comment on column public.team_profiles.user_id is 'Tài khoản coach sở hữu hồ sơ — chỉ người này sửa được hồ sơ trên web (khu Coach › Hồ sơ của tôi).';

-- Ảnh hồ sơ: coach tải vào thư mục riêng <trung tâm>/doi-ngu/<tài khoản>/ của kho anh-cong-khai.
do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    drop policy if exists "Coach tải ảnh hồ sơ của mình" on storage.objects;
    create policy "Coach tải ảnh hồ sơ của mình" on storage.objects for insert to authenticated
      with check (
        bucket_id = 'anh-cong-khai'
        and (storage.foldername(name))[2] = 'doi-ngu'
        and (storage.foldername(name))[3] = auth.uid()::text
        and public.is_coach_member(((storage.foldername(name))[1])::uuid)
      );
  end if;
end $$;
