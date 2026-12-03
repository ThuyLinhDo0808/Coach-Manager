-- Chi phí đào tạo (chủ sản phẩm, 03/12/2026):
--   • Bảng giá chuyển sang coaches.settings.teach_prices dạng mới (nhiều khoá học cùng giá, giá 1 giờ, các mục đã gồm)
--     và settings.service_prices (chi phí dịch vụ báo giá thêm) — chỉ là jsonb, không cần đổi cột.
--   • Lớp lưu dịch vụ học viên dùng thêm và tổng tiền dịch vụ mỗi học viên (ngoài học phí, không đem chia).
--   • Nhu cầu có nguồn "hotline".
-- Chạy lại nhiều lần cũng không sao.
alter table public.classes add column if not exists services text[] not null default '{}';
alter table public.classes add column if not exists service_fee int check (service_fee is null or service_fee >= 0);

alter table public.leads drop constraint if exists leads_origin_check;
alter table public.leads add constraint leads_origin_check
  check (origin in ('form', 'hotline', 'facebook', 'zalo', 'tiktok', 'gioi-thieu', 'truc-tiep', 'khac', 'nexuszone'));
