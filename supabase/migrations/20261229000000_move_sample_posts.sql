-- Bài viết chỉ có một nơi sửa: Coach Manager (04/12/2026, chủ sản phẩm).
-- Trước đây 3 bài mẫu của trang academy.nexuszone.vn nằm ở database NexusZone (bảng academy_posts, Admin sửa),
-- còn bài của Quản lý đào tạo nằm ở bảng posts của database này — hai nơi không thấy bài của nhau.
-- Từ nay bài viết do Quản lý đào tạo viết / sửa / xoá ở /quan-ly/bai-viet; Admin NexusZone chỉ xem.
-- Migration này chép 3 bài mẫu sang trung tâm mặc định (mã `trung-muoi`). Bên pickleball-manager, migration
-- 20271204120000_academy_posts_moved.sql xoá bản cũ — chạy file này trước để trang Academy không trống bài.
-- Chạy lại không sao: bài đã có (cùng mã đường dẫn) thì bỏ qua.

insert into public.posts (coach_id, slug, title, excerpt, topic, body, read_minutes, status, published_at, sport)
select c.id, v.slug, v.title, v.excerpt, v.topic, v.body, v.read_minutes, 'da-dang', now() - v.age, 'pickleball'
from public.coaches c
cross join (values
  ('5-loi-nguoi-moi-hay-gap', '5 lỗi người mới chơi pickleball hay gặp',
   'Cầm vợt quá chặt, đứng sai vị trí sau khi giao bóng… và cách sửa từng lỗi.', 'ky-thuat', 2, interval '0 hours',
   '## 1. Cầm vợt quá chặt
Cầm chặt làm cổ tay cứng, bóng nảy mạnh và khó kiểm soát. Hãy cầm với lực khoảng 4/10.

## 2. Đứng lại ở cuối sân
Sau cú trả giao bóng, hãy lên khu bếp cùng đồng đội.

## 3. Đánh mạnh mọi quả
Điểm số đến từ sự ổn định. Tập dink và drop trước khi tập drive.

## 4. Không gọi bóng
Đánh đôi cần nói với nhau: "của tôi", "của bạn", "ra".

## 5. Quên luật khu bếp
Không volley khi đang đứng trong khu bếp hoặc chạm vạch.'),
  ('chon-vot-dau-tien', 'Chọn cây vợt đầu tiên thế nào',
   'Trọng lượng, mặt vợt, cán vợt: ba điều cần biết trước khi mua cây vợt đầu tiên.', 'dung-cu', 2, interval '1 hours',
   '## Trọng lượng
Người mới nên chọn vợt 220–235 g: đủ đầm, không mỏi tay.

## Mặt vợt
Mặt carbon cho kiểm soát tốt; mặt sợi thuỷ tinh cho lực nảy.

## Cán vợt
Cầm thử: ngón trỏ tay kia đặt vừa khe giữa các ngón và lòng bàn tay là vừa.'),
  ('dupr-la-gi', 'DUPR là gì và đọc điểm thế nào',
   'Giải thích ngắn về điểm DUPR, cách tính và vì sao nên có DUPR ID.', 'luat', 2, interval '2 hours',
   '## DUPR là gì
DUPR là thang điểm trình độ pickleball dùng chung toàn cầu, từ 2.0 đến 8.0.

## Điểm thay đổi thế nào
Điểm cập nhật theo kết quả trận và trình độ của đối thủ.

## Vì sao nên có DUPR ID
Để ghép kèo đúng trình độ và theo dõi tiến bộ của mình qua từng tháng.')
) as v (slug, title, excerpt, topic, read_minutes, age, body)
where c.slug = 'trung-muoi'
on conflict (coach_id, slug) do nothing;
