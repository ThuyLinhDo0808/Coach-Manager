-- Đối soát chuyển khoản tự động qua SePay (gói miễn phí).
-- SePay theo dõi tài khoản ngân hàng nhận học phí; mỗi khoản tiền vào, SePay gọi webhook
--   POST https://coach.nexuszone.vn/api/sepay   (header Authorization: Apikey <khoá>)
-- Web chuyển nguyên nội dung sang hàm sepay_receive bằng khoá công khai; hàm tự so khoá với Supabase Vault
-- (bí mật 'sepay_api_key', đặt tay, không nằm trong repo), lưu giao dịch, rồi tìm offer có mã chuyển khoản
-- (ví dụ "CTM 7K2QX9") trong nội dung. Khớp và đủ tiền: offer chuyển sang "đã báo chuyển", ghi chú "Ngân hàng đã
-- nhận" — Team Leader / quản lý vẫn bấm Xác nhận tiền (không tự tạo học viên).

alter table public.offers add column if not exists bank_amount int check (bank_amount >= 0);
alter table public.offers add column if not exists bank_received_at timestamptz;

create table if not exists public.bank_transactions (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid references public.coaches (id) on delete cascade,
  sepay_id bigint not null unique,
  gateway text,
  account_number text,
  amount bigint not null,
  content text,
  reference text,
  tx_time timestamptz,
  offer_id uuid references public.offers (id) on delete set null,
  -- khop: đủ số cần chuyển · thieu: khớp mã nhưng thiếu tiền · khong-khop: không tìm thấy mã offer
  match_status text not null check (match_status in ('khop', 'thieu', 'khong-khop')),
  created_at timestamptz not null default now()
);
create index if not exists bank_transactions_coach on public.bank_transactions (coach_id, created_at desc);
create index if not exists bank_transactions_offer on public.bank_transactions (offer_id);
alter table public.bank_transactions enable row level security;
drop policy if exists "Xem giao dịch ngân hàng" on public.bank_transactions;
create policy "Xem giao dịch ngân hàng" on public.bank_transactions for select to authenticated
  using (coach_id is not null and public.has_any_role(coach_id, array['chu', 'quan-ly']));
revoke insert, update, delete on public.bank_transactions from anon, authenticated;
grant select on public.bank_transactions to authenticated;

-- Chữ in hoa, bỏ dấu cách / ký tự lạ: ngân hàng hay đổi "CTM 7K2QX9" thành "CTM7K2QX9" hoặc "ctm-7k2qx9".
create or replace function public.memo_norm(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select regexp_replace(upper(coalesce(p, '')), '[^A-Z0-9]', '', 'g');
$$;

-- Nhận một giao dịch từ webhook SePay. Trả {success, …}. Lỗi: unauthorized (sai khoá / chưa đặt khoá).
create or replace function public.sepay_receive(p_key text, p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_secret text := public.notify_secret('sepay_api_key');
  v_id bigint;
  v_amount bigint;
  v_content text;
  v_offer public.offers;
  v_coach uuid;
  v_total bigint;
  v_status text;
  v_tx uuid;
begin
  if v_secret is null or p_key is null or md5(p_key) <> md5(v_secret) then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  if coalesce(p ->> 'transferType', 'in') <> 'in' then
    return jsonb_build_object('success', true, 'ignored', 'not_incoming');
  end if;
  v_id := nullif(p ->> 'id', '')::bigint;
  v_amount := coalesce(nullif(p ->> 'transferAmount', '')::numeric, 0)::bigint;
  v_content := left(concat_ws(' ', p ->> 'content', p ->> 'code', p ->> 'description'), 500);
  if v_id is null or v_amount <= 0 then
    return jsonb_build_object('success', true, 'ignored', 'bad_payload');
  end if;
  if exists (select 1 from public.bank_transactions t where t.sepay_id = v_id) then
    return jsonb_build_object('success', true, 'duplicate', true);
  end if;

  -- Offer còn mở có mã chuyển khoản nằm trong nội dung (kể cả đã hết hạn: tiền đã về thì vẫn khớp).
  select * into v_offer from public.offers o
    where o.status in ('cho', 'da-bao') and length(public.memo_norm(o.memo)) >= 6
      and position(public.memo_norm(o.memo) in public.memo_norm(v_content)) > 0
    order by o.created_at desc limit 1;

  -- Trung tâm theo số tài khoản nhận (tài khoản chính hoặc tài khoản ảo VA của SePay, ví dụ BIDV "96247NZ8504").
  v_coach := coalesce(
    v_offer.coach_id,
    (select c.id from public.coaches c
       where length(public.memo_norm(c.settings -> 'payout' ->> 'account_no')) >= 6
         and public.memo_norm(c.settings -> 'payout' ->> 'account_no') in (public.memo_norm(p ->> 'accountNumber'), public.memo_norm(p ->> 'subAccount'))
       limit 1)
  );

  if v_offer.id is null then
    v_status := 'khong-khop';
  else
    v_total := v_amount + coalesce((select sum(t.amount) from public.bank_transactions t where t.offer_id = v_offer.id), 0);
    v_status := case when v_total >= v_offer.pay_now then 'khop' else 'thieu' end;
  end if;

  insert into public.bank_transactions (coach_id, sepay_id, gateway, account_number, amount, content, reference, tx_time, offer_id, match_status)
  values (v_coach, v_id, left(p ->> 'gateway', 60), left(p ->> 'accountNumber', 40), v_amount, v_content, left(p ->> 'referenceCode', 80),
    (nullif(p ->> 'transactionDate', '')::timestamp at time zone 'Asia/Ho_Chi_Minh'), v_offer.id, v_status)
  returning id into v_tx;

  if v_offer.id is not null then
    update public.offers
      set bank_amount = v_total::int, bank_received_at = now(),
          status = case when v_status = 'khop' then 'da-bao' else status end,
          reported_at = case when v_status = 'khop' then coalesce(reported_at, now()) else reported_at end
      where id = v_offer.id;
    insert into public.lead_notes (coach_id, lead_id, author_id, body, kind)
    values (v_offer.coach_id, v_offer.lead_id, null,
      'Ngân hàng báo đã nhận ' || to_char(v_amount, 'FM999G999G999') || ' đ (SePay' || coalesce(', ' || nullif(p ->> 'gateway', ''), '') || ').'
        || case when v_status = 'khop' then ' Đủ số cần chuyển — bấm Xác nhận tiền.'
                else ' Mới nhận ' || to_char(v_total, 'FM999G999G999') || ' / ' || to_char(v_offer.pay_now, 'FM999G999G999') || ' đ.' end,
      'he-thong');
  end if;
  return jsonb_build_object('success', true, 'match', v_status);
end;
$$;
revoke all on function public.sepay_receive(text, jsonb) from public;
grant execute on function public.sepay_receive(text, jsonb) to anon, authenticated;
