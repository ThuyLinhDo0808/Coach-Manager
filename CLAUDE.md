# Coach Manager — quy ước dự án

@AGENTS.md

Web của **NexusZone Academy** — trung tâm đào tạo pickleball: trang công khai (trung tâm, đội ngũ coach, khoá học, video, lịch & sân, bài viết, đánh giá, đăng ký học thử) và khu quản lý cho đội ngũ (tuyển sinh, lớp, buổi dạy, học viên, tài chính, chia tiền). Coach trưởng / gương mặt đại diện là Coach Trung Muối. Tên dự án / repo là "Coach Manager" (`ThuyLinhDo0808/coach-manager`, tên cũ `coach-trung-muoi`); trung tâm mặc định có mã `trung-muoi` (`NEXT_PUBLIC_DEFAULT_COACH_SLUG`).
**Liên kết với NexusZone Play** (repo `pickleball-manager`) **qua API, không dùng chung code**: hai database riêng; máy chủ NexusZone gọi các hàm `nz_*` của database này bằng khoá máy chủ đặt trong biến môi trường trên Render (chỉ các hàm đó, xem `20261130000000_nexuszone_link.sql`). Web này vẫn chỉ dùng khoá công khai. Đổi dữ liệu trả qua các hàm `nz_*` thì phải sửa cả bên pickleball-manager (`backend/src/services/academyLink.js`). Ngoại lệ duy nhất: đăng nhập — mọi người (học viên, coach, đội ngũ) đăng nhập bằng tài khoản NexusZone ngay trên `/dang-nhap` (trình duyệt gọi `api.nexuszone.vn/api/public/auth/academy-login`); máy chủ NexusZone dùng Auth admin của project này để tạo / tìm tài khoản cùng email, ghi `app_metadata.nz_user_id`, trả mã đăng nhập một lần (web đổi bằng `verifyOtp`). Tài khoản đội ngũ (tạo, thêm tài khoản có sẵn, đổi vai trò, gỡ) **chỉ Admin NexusZone làm trong phần mềm NexusZone Admin** (máy chủ NexusZone gọi các hàm `nz_staff_*`, xem `20261209000000_nexuszone_staff.sql`, và `backend/src/services/academyStaff.js` bên pickleball-manager); trên web không có thao tác này. Không có đăng nhập email + mật khẩu riêng của web nữa.
**Cài đặt chỉ Admin sửa** (web chỉ xem; database chặn, `20261210000000_admin_only_settings.sql`): tên / mã / logo / câu giới thiệu ngắn / khu vực của trung tâm, tài khoản nhận tiền (`settings.payout`, `settings.collect`), email thông báo (`settings.notify`), tỉ lệ chia (`split_rules`). Đừng thêm form sửa các mục này trên web; đổi cấu trúc của chúng thì sửa cả `backend/src/services/academyCenter.js` bên pickleball-manager.
**Vai trò**: không còn Team Leader. Vai trò quản lý duy nhất là **Quản lý đào tạo** (toàn quyền vận hành trung tâm), trong code / database mang mã `chu` (mã `quan-ly` cũ chỉ còn để đọc dữ liệu cũ); còn lại `co-dong`, `sale`, `coach`, `tro-giang`. Đừng hiển thị chữ "Team Leader".
**Trang `academy.nexuszone.vn`** (nằm trong repo `pickleball-manager`) **lấy nội dung công khai từ database này**: khoá công khai (`courses`), lớp đang tuyển (`list_open_classes`), sân (`venues`), bài đã đăng (`posts`), đánh giá công khai (`reviews`), hồ sơ đội ngũ (`team_profiles`, chưa có thì hồ sơ trung tâm `coaches`); form đăng ký học ở đó gọi `submit_lead` (nguồn ghi "NexusZone Academy"). Đổi tên cột, điều kiện công khai hay tham số của các bảng / hàm này thì phải sửa cả `backend/src/services/coachManager.js` bên pickleball-manager.
**Tên miền của web này: `https://coach.nexuszone.vn`** (trang công khai + khu học viên `/hoc-vien`, khu Coach `/coach`, khu quản lý `/quan-ly`; hồ sơ từng coach ở `/doi-ngu/<mã>` — trang Academy dẫn link tới đó, đừng đổi đường dẫn này).

## Định hướng
- **NexusZone Academy là trung tâm đào tạo — mảng chính của web.** Trang công khai đứng tên trung tâm; Coach Trung Muối là Coach trưởng, được làm nổi bật (cột trái, tab Giới thiệu, hồ sơ riêng) vì học viên ưu tiên học thầy có tiếng.
- Các coach khác là **coach hợp tác (dạy thuê)** của trung tâm: vai trò Coach, nhận 50% học phí buổi mình đứng lớp; học viên và thương hiệu thuộc trung tâm. Mỗi coach có hồ sơ công khai ở tab Đội ngũ.
- **Xây thương hiệu cho coach là dịch vụ phụ**: coach nào muốn thì đặt hàng NexusZone làm (thiết kế, nội dung, web riêng). Không phải mục tiêu chính của web này.
- Khi trung tâm lớn (Trung và trợ giảng không dạy hết): mở rộng đội ngũ coach hợp tác, có thể thêm cơ sở. Giữ dữ liệu đo được (nguồn nhu cầu, tỉ lệ chốt, học tiếp, DUPR tăng, doanh thu) để chứng minh chất lượng đào tạo.
- Khi viết code: không gắn cứng tên trung tâm hay tên coach — tên, logo, giới thiệu lấy từ bảng `coaches` (hồ sơ trung tâm), hồ sơ từng coach lấy từ `team_profiles`; dữ liệu mới luôn có `coach_id` và RLS theo trung tâm.

## Công nghệ
- Next.js 16 (App Router, TypeScript), Tailwind CSS v4. Không bật `cacheComponents`; trang công khai dùng `export const revalidate`.
- Supabase (project riêng, tổ chức "ThuyLinhDo0808's Org"). Lược đồ trong `supabase/migrations/`.
- Deploy: Vercel. CI: GitHub Actions chỉ chạy khi push lên main hoặc có PR (lint, typecheck, test, build) — **không thêm workflow chạy theo lịch**.

## Dữ liệu
- Bảng `coaches` là hồ sơ **trung tâm** (tên, logo, giới thiệu, số liệu, liên hệ, cài đặt); `team_profiles` là hồ sơ công khai từng coach (Coach trưởng có `is_head`). Mọi bảng có `coach_id` (mã trung tâm). Quyền do RLS quyết định:
  khách chỉ đọc nội dung công khai và gửi nhu cầu qua hàm `submit_lead`; thành viên (`coach_members`, vai trò owner/sale) đọc ghi dữ liệu coach của mình.
- Email thông báo gửi từ database (pg_net → Resend, nhắc lịch bằng pg_cron), khoá trong Supabase Vault — xem `20261204000000_email_notify.sql`. Không gửi email từ code Next.js, không thêm workflow GitHub Actions theo lịch.
- Web chỉ dùng URL + khoá công khai (publishable key), đọc ở phía server trong `src/lib/env.ts` (nhận cả tên biến do tích hợp Vercel ↔ Supabase tự thêm). Code không bao giờ đọc service role / secret key.
- Chưa cấu hình Supabase thì web tự dùng nội dung mẫu trong `src/lib/sample-data.ts`.

## Giao diện
- Tiếng Việt cho mọi chữ trên giao diện và câu trả lời.
- **Khu Quản lý, Coach, Học viên bám mẫu chủ sản phẩm chọn (01/12/2026)**: khu Quản lý theo Edgrove / Arpeo (demo.codeandchill.store/edgrove, /arpeo) — menu trái **sáng** (mục đang chọn nền trắng viền mảnh), thẻ người dùng cuối menu, thanh trên có đường dẫn + ngày + tài khoản, trang chủ là lời chào + câu tóm tắt, ô số liệu (ô đầu nền navy, ô bấm được có mũi tên ↗), lịch tuần + dòng thời gian hôm nay, việc cần xử lý có nút "Mở". Khu Coach và Học viên theo Tutelo (demo.codeandchill.store/tutelo) — thanh biểu tượng hẹp bên trái (mục đang mở là nút tròn navy) + khung trắng bo lớn; thanh trên có tiêu đề to + ngày trong viên xám + nút tròn navy + tài khoản; nội dung đặt thẳng trên nền khung (thẻ `card` trong `panel` không viền), tiêu đề mục 22px; danh sách người dạng hàng `trow`, lịch dạng thẻ ngày `dcard` (buổi gần nhất nền navy) + giờ bên phải; cột phải xám `gpanel` với biểu tượng tròn navy `ricon` và vòng tiến độ vạch `TickRing`. Trang chủ Coach riêng (`src/app/quan-ly/coach-home.tsx`): học viên của tôi, lịch dạy, lớp của tôi, tiến độ tháng; học viên: lịch học dạng thẻ ngày, cột phải buổi tiếp theo, gói của tôi, tiến độ gói. Điện thoại: thanh đáy trắng nổi, mục đang chọn là khối navy. Chữ **Be Vietnam Pro** (dáng như Urbanist của mẫu, đủ dấu tiếng Việt), tiêu đề chữ thường đậm 600, số liệu 500. Navy `#0B1F3F` là màu chủ đạo (nút chính, ô số liệu đầu, mục đang chọn), xanh chanh `#B6F03B` chỉ là điểm nhấn nhỏ. Không dùng chữ in hoa kiểu Oswald, không vẽ vạch sân, không băng navy đầu trang (các bản trước bị chê xấu).
- Các lớp dùng chung (`card`, `btn`, `pill`, `chip`, `seg`, `tile`, `input`, `phead`, `kpis`, `hero`, `datebox`, `week`, `slot`, `topbar`, `crumbs`, `datepill`, `rail`, `panel`, `ptitle`, `searchpill`, `trow`, `dcard`, `gpanel`, `ricon`…) nằm trong `src/app/globals.css`; ưu tiên dùng lại, không tự chế kiểu mới. Nền `#f3f5f8`, thẻ trắng viền `#e6e9ef` bo 20px. `btn primary` là nút navy; `btn lime` khi cần nút xanh chanh.
- Điện thoại là dưới 768px: dùng `hide-m` / `only-m`. Lớp `display` của Tailwind thắng lớp trong `@layer components`, nên khi cần ẩn theo màn hình hãy dùng `hide-m` / `only-m`.
- Phải đẹp ở 1440px và 390px. Điện thoại: hồ sơ thu gọn trên đầu, tab cuộn ngang, nút "Đăng ký học thử" dính đáy.
- Tên trung tâm hiển thị là "NexusZone Academy", Coach trưởng là "Coach Trung Muối" — cả hai lấy từ database (hình trong đặc tả dùng tên giả). Tên dự án / repo là "Coach Manager".

## Quy trình
- Từ sau lần đẩy khung đầu tiên: làm trên nhánh riêng + PR vào `main`.
- Trước khi đẩy: `npm run lint && npm run typecheck && npm test && npm run build`.

## Cấu trúc
- **Một web, ba khu**: học viên (trang giới thiệu ở academy.nexuszone.vn + `/hoc-vien`, đăng nhập bằng tài khoản NexusZone, dữ liệu qua `my_portal()`), Coach (`/coach`: coach, trợ giảng), Quản lý (`/quan-ly`: quản lý đào tạo, cổ đông, sale). Vai trò theo khu ở `ZONES` (`src/lib/permissions.ts`); `session.roles` / `perms` chỉ gồm vai trò của khu đang mở. Trang khu Coach xuất lại trang của `src/app/quan-ly/**` — trong trang dùng chung, link viết `${session.base}/…` (hoặc `zoneBase()`), dữ liệu dạy học đọc qua `teachingFor(session)`, làm mới bằng `revalidateZones()`.
- **Trang giới thiệu nằm ở academy.nexuszone.vn** (repo pickleball-manager), không làm lại ở đây: `/`, khoá học, đội ngũ, bài viết, đánh giá, video, lịch & sân chuyển hướng sang đó (`next.config.ts`, `ACADEMY_URL` trong `src/lib/env.ts`). `src/app/(public)/(tabs)/` chỉ còn hồ sơ từng coach `/doi-ngu/<mã>` (dùng chung `PublicShell`, thanh tab dẫn sang Academy); `src/app/(public)/dang-ky/` — form nhu cầu.
- `src/app/quan-ly/` — khu quản lý (cần đăng nhập; `src/proxy.ts` chặn sớm, RLS quyết định quyền). Mục chưa có route riêng rơi vào `[...muc]`. Server action dùng chung trong `src/app/quan-ly/_actions/`.
- Cài đặt / Nội dung chỉ dành cho owner (`requireOwner()` trong `src/lib/owner.ts`); Thu chi / Thống kê kiểm tra `session.role === "owner"`.
- Số buổi đã dùng của một đăng ký = điểm danh ở buổi của lớp gốc + buổi học bù gắn đăng ký đó (`attendance.enrollment_id`): ở TypeScript dùng `attendanceOf()` (`src/lib/teaching.ts`), ở SQL dùng `enrollment_used()`. Đừng đếm theo `class_id` của buổi nữa.
- Dữ liệu theo phiên: `src/lib/teaching-data.ts` (lớp, buổi, học viên), `src/lib/money-data.ts` (sổ, offer), `src/lib/settings-data.ts`. Giờ luôn theo giờ Việt Nam qua `src/lib/time.ts`.
- `src/lib/data.ts` đọc nội dung công khai; `src/lib/admin-data.ts` đọc theo phiên đăng nhập; `src/lib/lead-schema.ts` kiểm tra dữ liệu form.
- Lộ trình các đợt: xem README.
- Không chạy được Supabase cục bộ trong phiên cloud; kiểm tra SQL bằng Postgres có sẵn (giả lập schema `auth`), giao diện quản lý bằng trang tạm với dữ liệu giả (không commit).
