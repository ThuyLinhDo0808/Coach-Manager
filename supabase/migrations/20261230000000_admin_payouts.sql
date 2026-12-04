-- Chi trả do Admin NexusZone đánh dấu (04/12/2026, chủ sản phẩm): học viên chuyển học phí vào tài khoản của doanh
-- nghiệp, nên công ty (Admin NexusZone) là người chuyển tiền cho coach, trợ giảng, sale và đánh dấu "đã trả" — trong
-- phần mềm NexusZone Admin (Cổ đông › Lợi nhuận › Chi trả & đối soát). Trên web, Quản lý đào tạo vẫn chốt tháng và
-- sửa số (có lý do, ghi nhật ký) nhưng không đánh dấu đã trả / bỏ đánh dấu nữa.
-- Máy chủ NexusZone gọi nz_payout_mark bằng khoá máy chủ (chỉ service_role), xem backend/src/services/coachWeb.js
-- bên pickleball-manager. Chạy lại không sao.

-- Web: chặn đánh dấu đã trả (giữ chữ ký hàm để bản web cũ nhận lỗi rõ ràng).
create or replace function public.mark_payout(p_payout uuid, p_paid boolean, p_proof text, p_note text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  raise exception 'admin_only' using errcode = '42501', hint = 'Admin NexusZone đánh dấu đã trả trong phần mềm NexusZone Admin.';
end;
$$;
revoke all on function public.mark_payout(uuid, boolean, text, text) from public, anon;
grant execute on function public.mark_payout(uuid, boolean, text, text) to authenticated;

-- Máy chủ NexusZone: đánh dấu / bỏ đánh dấu đã trả một dòng chi trả (người, không phải quỹ). p_actor là tên hiển thị
-- của người bấm trong phần mềm Admin (ghi vào nhật ký Chi trả). Bỏ đánh dấu cần lý do.
create or replace function public.nz_payout_mark(p_payout uuid, p_paid boolean, p_note text, p_actor text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.split_payouts;
  v_note text := nullif(trim(coalesce(p_note, '')), '');
  v_actor text := 'Admin NexusZone' || coalesce(' · ' || nullif(left(trim(coalesce(p_actor, '')), 80), ''), '');
begin
  select * into p from public.split_payouts where id = p_payout;
  if p.id is null then
    raise exception 'payout_missing';
  end if;
  if p.party_kind <> 'nguoi' then
    raise exception 'payout_fund';
  end if;
  if p_paid then
    if p.paid_at is null then
      update public.split_payouts set paid_at = now(), paid_by = null, paid_note = left(v_note, 300) where id = p.id;
      insert into public.split_audit (coach_id, month, payout_id, party_name, action, old_amount, new_amount, reason, actor, actor_name)
      values (p.coach_id, p.month, p.id, p.party_name, 'da-tra', p.amount, p.amount, left(v_note, 300), null, v_actor);
    end if;
  else
    if v_note is null or length(v_note) < 3 then
      raise exception 'reason_required';
    end if;
    if p.paid_at is not null then
      update public.split_payouts set paid_at = null, paid_by = null where id = p.id;
      insert into public.split_audit (coach_id, month, payout_id, party_name, action, old_amount, new_amount, reason, actor, actor_name)
      values (p.coach_id, p.month, p.id, p.party_name, 'bo-da-tra', p.amount, p.amount, left(v_note, 300), null, v_actor);
    end if;
  end if;
  return (select jsonb_build_object('id', id, 'paid_at', paid_at, 'paid_note', paid_note) from public.split_payouts where id = p.id);
end;
$$;
revoke all on function public.nz_payout_mark(uuid, boolean, text, text) from public, anon, authenticated;
grant execute on function public.nz_payout_mark(uuid, boolean, text, text) to service_role;
