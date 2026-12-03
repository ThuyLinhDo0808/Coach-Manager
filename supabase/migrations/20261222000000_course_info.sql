-- Thông tin khoá học (chủ sản phẩm, 03/12/2026) để hiển thị trên trang chủ Academy:
--   • durations: thời lượng mỗi buổi theo size lớp, ví dụ {"1:1": [60, 90], "1:4": [120]} (phút).
--   • skills: nội dung / kỹ thuật được học trong khoá (danh sách).
-- Chạy lại nhiều lần cũng không sao.
alter table public.courses add column if not exists durations jsonb not null default '{}';
alter table public.courses drop constraint if exists courses_durations_object;
alter table public.courses add constraint courses_durations_object check (jsonb_typeof(durations) = 'object');
alter table public.courses add column if not exists skills text[] not null default '{}';
