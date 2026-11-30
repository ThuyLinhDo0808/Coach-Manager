-- Học viên bấm "Tôi đã chuyển khoản" sau khi SePay đã báo tiền về (hoặc bấm lần hai): trước đây báo
-- "đã hết hạn hoặc đã được xử lý" dù tiền đã nhận. Nay coi là thành công và nhận thêm ảnh chuyển khoản nếu chưa có;
-- trang thanh toán hiện "Ngân hàng đã nhận tiền" khi SePay đã khớp đủ.

create or replace function public.get_offer(p_token uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'title', o.title,
    'student_name', l.full_name,
    'list_price', o.list_price,
    'discount_pct', o.discount_pct,
    'amount', o.amount,
    'pay_now', o.pay_now,
    'memo', o.memo,
    'expires_on', o.expires_on,
    'status', o.status,
    'coach_name', c.display_name,
    'payout', coalesce(c.settings -> 'payout', '{}'::jsonb),
    'zalo', c.contacts ->> 'zalo',
    'require_proof', coalesce((c.settings -> 'collect' ->> 'require_proof')::boolean, true),
    'has_proof', o.proof_path is not null,
    'coach_id', o.coach_id,
    'trial_deduction', o.trial_deduction,
    'bank_received', coalesce(o.bank_amount, 0) >= o.pay_now and o.bank_amount is not null
  )
  from public.offers o
  join public.leads l on l.id = o.lead_id
  join public.coaches c on c.id = o.coach_id
  where o.token = p_token;
$$;

create or replace function public.report_offer_paid(p_token uuid, p_proof text default null)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v public.offers;
  v_need boolean;
begin
  select * into v from public.offers where token = p_token;
  if v.id is null or v.status in ('huy', 'da-xac-nhan') then
    return false;
  end if;
  -- Đã báo chuyển rồi (học viên bấm lần hai, hoặc SePay báo tiền về trước khi học viên bấm):
  -- không đổi trạng thái, chỉ nhận thêm ảnh nếu chưa có.
  if v.status = 'da-bao' then
    if p_proof is not null and p_proof like v.coach_id::text || '/offer/' || v.token::text || '/%' and v.proof_path is null then
      update public.offers set proof_path = p_proof where id = v.id;
      insert into public.lead_notes (coach_id, lead_id, author_id, body, kind)
      values (v.coach_id, v.lead_id, null, 'Học viên gửi ảnh chuyển khoản.', 'he-thong');
    end if;
    return true;
  end if;
  if v.expires_on is not null and v.expires_on < (now() at time zone 'Asia/Ho_Chi_Minh')::date then
    return false;
  end if;
  if p_proof is not null and p_proof not like v.coach_id::text || '/offer/' || v.token::text || '/%' then
    raise exception 'bad_proof' using errcode = 'P0001';
  end if;
  select coalesce((c.settings -> 'collect' ->> 'require_proof')::boolean, true) into v_need from public.coaches c where c.id = v.coach_id;
  if v_need and p_proof is null then
    raise exception 'proof_required' using errcode = 'P0001';
  end if;
  update public.offers set status = 'da-bao', reported_at = now(), proof_path = coalesce(p_proof, proof_path) where id = v.id;
  insert into public.lead_notes (coach_id, lead_id, author_id, body, kind)
  values (v.coach_id, v.lead_id, null,
    'Học viên báo đã chuyển khoản ' || v.pay_now || ' đ (' || v.memo || ')' || case when p_proof is not null then ', có ảnh chuyển khoản' else '' end || '. Chờ xác nhận tiền.',
    'he-thong');
  return true;
end;
$$;
