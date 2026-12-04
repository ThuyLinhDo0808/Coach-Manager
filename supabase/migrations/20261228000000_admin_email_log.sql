-- Email thông báo chỉ còn trong phần mềm NexusZone Admin (chủ sản phẩm, 04/12): web Academy bỏ trang Cài đặt › Thông báo
-- (và Tỉ lệ chia & cổ đông, tài khoản nhận tiền — những mục web chỉ xem). Admin cần thấy nhật ký email gần đây và biết
-- khoá Resend đã đặt chưa, nên nz_center_get trả thêm:
--   email_ready  — true khi Supabase Vault đã có 'resend_api_key' (không trả khoá)
--   email_log    — 20 email gần nhất của trung tâm (thời điểm, loại, người nhận, tiêu đề, trạng thái, lỗi)
-- Giữ nguyên các khoá cũ; máy chủ NexusZone (backend/src/services/academyCenter.js) đọc thêm hai khoá này.

create or replace function public.nz_center_get(p_coach uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'id', c.id, 'slug', c.slug, 'display_name', c.display_name, 'tagline', c.tagline, 'area', c.area, 'avatar_url', c.avatar_url,
    'payout', coalesce(c.settings -> 'payout', '{}'::jsonb),
    'collect', coalesce(c.settings -> 'collect', '{}'::jsonb),
    'notify', coalesce(c.settings -> 'notify', '{}'::jsonb),
    'split_rules', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'effective_from', r.effective_from, 'sale_bp', r.sale_bp, 'coach_bp', r.coach_bp, 'reserve_bp', r.reserve_bp,
        'ops_bp', r.ops_bp, 'dev_bp', r.dev_bp, 'shareholders', r.shareholders, 'note', r.note) order by r.effective_from desc)
      from public.split_rules r where r.coach_id = c.id), '[]'::jsonb),
    'members', coalesce((select jsonb_agg(jsonb_build_object('user_id', m.user_id, 'display_name', m.display_name, 'roles', m.roles) order by m.created_at)
      from public.coach_members m where m.coach_id = c.id), '[]'::jsonb),
    'email_ready', public.notify_secret('resend_api_key') is not null,
    'email_log', coalesce((select jsonb_agg(jsonb_build_object(
        'id', l.id, 'kind', l.kind, 'to_email', l.to_email, 'subject', l.subject, 'status', l.status, 'error', l.error, 'created_at', l.created_at)
        order by l.created_at desc)
      from (select * from public.notify_log n where n.coach_id = c.id order by n.created_at desc limit 20) l), '[]'::jsonb)
  )
  from public.coaches c where c.id = p_coach;
$$;

revoke all on function public.nz_center_get(uuid) from public, anon, authenticated;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.nz_center_get(uuid) to service_role;
  end if;
end $$;
