-- Gói đã mua có trạng thái "Bảo lưu" như học viên (chủ sản phẩm, 02/12/2026): Đang học · Đã tốt nghiệp · Bảo lưu · Đã nghỉ.
-- Chạy lại nhiều lần cũng không sao.
alter table public.enrollments drop constraint if exists enrollments_status_check;
alter table public.enrollments add constraint enrollments_status_check check (status in ('dang-hoc', 'tot-nghiep', 'bao-luu', 'nghi'));
