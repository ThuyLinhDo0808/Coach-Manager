-- Tạo lịch dạy (chủ sản phẩm, 02/12/2026): lớp có "Khoá học" (chương trình), "Hình thức học" và số thứ tự khoá;
-- mã lớp (tên lớp) tự ghép: <Khoá học>_<Hình thức>_K<số thứ tự 2 chữ số>, ví dụ "Cơ bản_1:1_K01".
-- Danh sách khoá học / hình thức nằm trong code (src/lib/teaching.ts: PROGRAMS, FORMATS); database chỉ kiểm tra hình thức.
alter table public.classes add column if not exists program text check (program is null or char_length(program) <= 60);
alter table public.classes add column if not exists format text check (format is null or format in ('1:1', '1:2', '1:3', '1:4', 'ghep'));
alter table public.classes add column if not exists code_no int check (code_no is null or code_no between 1 and 999);
create index if not exists classes_program_format on public.classes (coach_id, program, format);
