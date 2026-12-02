-- Tin nhắn tách riêng theo người nhận (chủ sản phẩm, 02/12/2026):
-- - học viên nhắn TRUNG TÂM (staff_user_id trống): chỉ sale + quản lý đào tạo của trung tâm xem / trả lời;
-- - học viên nhắn riêng một COACH: chỉ coach đó xem / trả lời — quản lý đào tạo cũng không đọc được.
-- Trước đây (20261212000000_portal_chat.sql) quản lý đào tạo đọc được mọi cuộc trò chuyện.
create or replace function public.chat_staff_can(t public.chat_threads)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    case
      when t.staff_user_id is null then public.has_any_role(t.coach_id, array['chu', 'quan-ly', 'sale'])
      else t.staff_user_id = (select auth.uid())
    end
  );
$$;
revoke all on function public.chat_staff_can(public.chat_threads) from public, anon, authenticated;
