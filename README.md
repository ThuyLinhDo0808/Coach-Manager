# Coach Manager — web của NexusZone Academy

Web của **NexusZone Academy**, trung tâm đào tạo pickleball: trang công khai (giới thiệu trung tâm, đội ngũ coach, khoá học, kho video, lịch & sân, bài viết, đánh giá, đăng ký học thử) và khu quản lý cho đội ngũ (tuyển sinh, lớp, buổi dạy, học viên, tài chính, chia tiền). Coach trưởng: **Coach Trung Muối**. Mọi bảng có `coach_id` (mã trung tâm, mặc định `trung-muoi`).

## Chạy trên máy

```bash
npm install
cp .env.example .env.local   # điền URL + publishable key của Supabase; để trống thì dùng nội dung mẫu
npm run dev
```

## Deploy (Vercel)

Chỉ nhánh `main` được deploy (02/12/2026): `vercel.json` đặt *Ignored Build Step* = `scripts/vercel-ignore.sh`, bản xem thử của PR / nhánh khác bị bỏ qua vì gói miễn phí của team chỉ có 10 GB lưu bản deploy (dùng chung với play.nexuszone.vn). GitHub Actions vẫn kiểm tra mọi PR (lint, typecheck, test, build).

Biến môi trường thêm cho việc gộp database vào NexusZone Play (xem `pickleball-manager/docs/academy-merge.md`):
- `NEXT_PUBLIC_SUPABASE_SCHEMA` — khu chứa bảng / hàm Academy. Bỏ trống = `public` (project riêng như hiện nay); sau khi gộp đặt `academy` cùng lúc đổi `NEXT_PUBLIC_SUPABASE_URL` / khoá công khai sang project Play.
- `MAINTENANCE` — đặt `1` rồi Redeploy để mọi trang hiện *Đang nâng cấp* (mã 503) trong lúc chuyển dữ liệu; xoá đi và Redeploy để mở lại.

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy thử ở http://localhost:3000 |
| `npm run lint` / `npm run typecheck` / `npm test` | Kiểm tra |
| `npm run build` | Build bản production |

## Database

Migration nằm trong `supabase/migrations/`. Biến môi trường trên Vercel: xem `.env.example`.

Vùng chạy: Supabase ở Singapore nên `vercel.json` đặt hàm của Vercel chạy ở `sin1` (Singapore) — trang khu quản lý gọi database nhiều lần, chạy cùng vùng nhanh hơn rõ rệt. Kiểm tra: mở DevTools › Network, chọn một trang, xem header `x-vercel-id` (ví dụ `sin1::sin1::…` — phần cuối là nơi hàm chạy), hoặc Vercel › Project › Settings › Functions › Function Region.

Quy ước dự án: [CLAUDE.md](CLAUDE.md).

### Chạy migration bằng tay (SQL Editor của Supabase)

Chạy theo thứ tự, mỗi file một lần. Nếu Supabase hiện cảnh báo "destructive" hoặc "without RLS", chọn **Run and enable RLS**.

1. `supabase/migrations/20261116000000_init.sql` — bảng, RLS, hàm `submit_lead`
2. `supabase/migrations/20261116000100_grants.sql` — quyền cho API
3. `supabase/migrations/20261117000000_public_content_and_crm.sql` — bài viết, đánh giá, nhật ký nhu cầu
4. `supabase/migrations/20261118000000_settings_and_roles.sql` — cài đặt, vai trò trợ giảng
5. `supabase/migrations/20261118000100_classes_sessions_students.sql` — lớp, buổi học, học viên, điểm danh (xoá bảng `open_classes` sau khi chép sang `classes`)
6. `supabase/migrations/20261119000000_money_offers.sql` — sổ thu chi, offer, thanh toán
7. `supabase/migrations/20261120000000_settings_content.sql` — mời thành viên, mẫu tin nhắn, cột sân
8. `supabase/migrations/20261121000000_course_kind_nhom.sql` — thêm loại khoá "Nhóm nhỏ"
9. `supabase/migrations/20261122000000_stats_as_text.sql` — số liệu nổi bật của coach là chữ tự do
10. `supabase/migrations/20261123000000_roles_team.sql` — nhiều vai trò, người dạy / dạy thay, người chốt, quản lý xác nhận xếp lớp, quyền theo vai trò
11. `supabase/migrations/20261124000000_split_engine.sql` — bộ máy chia tiền: tỉ lệ & cổ đông, bút toán chia theo buổi × học viên (tự ghi khi điểm danh / hoàn tất buổi)
12. `supabase/migrations/20261125000000_month_close_funds.sql` — chốt tháng, bảng phải trả, nhật ký sửa, điều chỉnh tháng sau, các quỹ, trợ giảng, kho ảnh chứng từ riêng tư `chung-tu`
13. `supabase/migrations/20261126000000_reports.sql` — số tổng cho Báo cáo lãi / lỗ (quản lý, cổ đông xem được) và Hiệu suất coach
14. `supabase/migrations/20261127000000_venue_prices.sql` — bảng giá sân theo khung giờ (Thứ 2 – Thứ 6, Thứ 7 – Chủ nhật), chuyển giá thuê / giờ cũ sang
15. `supabase/migrations/20261128000000_profile_media.sql` — tải ảnh hồ sơ lên kho công khai `anh-cong-khai`; ảnh nền trang và bộ ảnh giới thiệu
16. `supabase/migrations/20261129000000_academy_team_profiles.sql` — web trung tâm: hồ sơ công khai từng coach (`team_profiles`), chép hồ sơ cũ thành Coach trưởng
17. `supabase/migrations/20261130000000_nexuszone_link.sql` — kết nối NexusZone Play: mã liên kết học viên, lịch học sang Play, DUPR về Academy, nhu cầu từ Play (hàm `nz_*` chỉ máy chủ NexusZone gọi)
18. `supabase/migrations/20261201000000_student_portal.sql` — khu học viên: hàm `my_portal`, `report_absence`, `cancel_absence`, `redeem_my_link` (chỉ dữ liệu của học viên đăng nhập bằng NexusZone), cột ghi chú / học viên tự báo nghỉ ở điểm danh
19. `supabase/migrations/20261202000000_makeup_sessions.sql` — học bù (bảng `makeups`, buổi bù riêng `kind = 'bu'`, điểm danh gắn đăng ký gốc), dời buổi do mưa (`rain_reschedule`), số buổi đã dùng tính cả buổi bù (`enrollment_used`)
20. `supabase/migrations/20261203000000_logic_fixes.sql` — ảnh chuyển khoản ở trang thanh toán, quản lý đào tạo xác nhận offer, báo nghỉ muộn, phí học thử (ghi thu + tự trừ vào offer), hoàn phí theo quy định, tự chia nhu cầu xoay vòng
21. `supabase/migrations/20261204000000_email_notify.sql` — email thông báo qua Resend gửi từ database (pg_net), nhắc lịch học 19:00 bằng pg_cron, nhật ký `notify_log`
22. `supabase/migrations/20261205000000_email_alerts.sql` — email đánh giá mới, cảnh báo 08:00 (nhu cầu quá 24 giờ, buổi chưa điểm danh, gói sắp hết, sinh nhật)
23. `supabase/migrations/20261206000000_sepay.sql` — đối soát chuyển khoản qua SePay: bảng `bank_transactions`, hàm `sepay_receive` (webhook `/api/sepay`), offer ghi "Ngân hàng đã nhận"
24. `supabase/migrations/20261207000000_report_paid_after_bank.sql` — học viên bấm "Tôi đã chuyển khoản" sau khi SePay đã báo tiền về vẫn thành công (nhận thêm ảnh), trang thanh toán hiện "Ngân hàng đã nhận tiền"
25. `supabase/migrations/20261208000000_qr_checkin.sql` — điểm danh bằng QR: mã theo buổi (`session_checkin_code`), học viên tự điểm danh có mặt (`student_checkin`)
26. `supabase/migrations/20261209000000_nexuszone_staff.sql` — tài khoản đội ngũ do Admin NexusZone quản lý (hàm `nz_staff_*`), gộp vai trò `quan-ly` vào `chu`, Sale xác nhận tiền.
27. `supabase/migrations/20261210000000_admin_only_settings.sql` — cài đặt chỉ Admin sửa (tên, logo, tài khoản nhận tiền, email thông báo, tỉ lệ chia; hàm `nz_center_*`, `nz_split_rule_*`).
28. `supabase/migrations/20261211000000_dupr_id.sql` — DUPR ID của học viên / nhu cầu, file thành viên club DUPR (`dupr_roster`, `import_dupr_roster`), điểm DUPR từ NexusZone (`nz_dupr_apply`, `nz_dupr_ids`, `nz_set_dupr_id`).
29. `supabase/migrations/20261212000000_portal_chat.sql` — khu học viên v2: tin nhắn học viên ↔ trung tâm / coach (`chat_threads`, `chat_messages`, `start_thread`, `send_message`, `my_threads`, `thread_messages`, `staff_threads`), gửi yêu cầu đặt lịch (`request_booking` → nhu cầu nguồn *Khu học viên* + tin nhắn), tiến trình (`my_progress`), giờ rảnh gắn coach (`free_slots.staff_user_id`), học viên tự tắt email nhắc lịch (`students.remind_email`, `set_my_reminder`). Kiểm tra: `supabase/tests/portal_chat_test.sql`.
30. `supabase/migrations/20261213000000_chat_private.sql` — tách hộp thư: tin học viên gửi trung tâm chỉ sale + quản lý đào tạo đọc; tin gửi riêng coach chỉ coach đó đọc (`chat_staff_can`).
31. `supabase/migrations/20261214000000_coach_ratings.sql` — học viên chấm 1–5 sao buổi đã học (`coach_ratings`, `rate_session`, `my_ratings`; quản lý đào tạo, cổ đông và coach được chấm xem), ngày sinh đội ngũ tự điền (`coach_members.birth_date`, `set_my_birth_date`). Kiểm tra: `supabase/tests/coach_ratings_test.sql`.
32. `supabase/migrations/20261215000000_chat_done.sql` — Hỗ trợ chia tab *Mới* / *Đã xử lý* (`chat_threads.staff_done_at`, `set_thread_done`, `staff_threads` trả thêm `done`; học viên nhắn mới thì tự quay lại *Mới*).
33. `supabase/migrations/20261216000000_student_level.sql` — khu vực sinh sống của học viên (`students.area`), trình độ coach chấm đầu / cuối khoá (`enrollments.level_start`, `level_end`, thang 1.0–5.5; `set_enrollment_level` cho coach dạy lớp hoặc quản lý đào tạo). Kiểm tra: `supabase/tests/student_level_test.sql`.
34. `supabase/migrations/20261217000000_class_code.sql` — lớp có Khoá học (`classes.program`), Hình thức học (`format`: 1:1, 1:2, 1:3, 1:4, ghép) và số thứ tự (`code_no`); mã lớp tự ghép `Cơ bản_1:1_K01`.
35. `supabase/migrations/20261218000000_class_pricing.sql` — học phí của lớp khi Tạo khoá học (`classes.price_per_session`, `minutes_per_session`, `paid_sessions`, `discount_pct`, `free_sessions`, `include_court`, `court_fee`) và buổi tặng (`class_sessions.is_free`: coach dạy miễn phí, không đem chia tiền). Bảng **Giá dạy** lưu ở `coaches.settings.teach_prices` (Cài đặt → Giá dạy). Kiểm tra: `supabase/tests/class_pricing_test.sql`.
36. `supabase/migrations/20261219000000_referrer.sql` — người giới thiệu học viên (`students` / `enrollments`: `referrer_id` thành viên đội hoặc `referrer_name` chỉ tên): người giới thiệu nhận 2% học phí mỗi buổi, phần Saler (người chốt) giảm 2% (10% → 8%); trạng thái học viên thêm `bao-luu` (Bảo lưu). Kiểm tra: `supabase/tests/referrer_test.sql`.
37. `supabase/migrations/20261220000000_enrollment_bao_luu.sql` — gói đã mua có trạng thái `bao-luu` (Bảo lưu).
38. `supabase/migrations/20261221000000_training_costs.sql` — lớp lưu dịch vụ học viên dùng thêm (`classes.services`, `service_fee`); nhu cầu có nguồn `hotline`. Bảng Chi phí đào tạo dạng mới ở `coaches.settings.teach_prices` (nhiều khoá học cùng giá, giá 1 giờ, mục đã gồm) và `settings.service_prices`.
39. `supabase/migrations/20261222000000_course_info.sql` — thông tin khoá học cho trang chủ: `courses.durations` (thời lượng mỗi buổi theo size lớp, ví dụ `{"1:1": [60, 90]}`), `courses.skills` (nội dung / kỹ thuật được học).
40. `supabase/migrations/20261223000000_course_plans.sql` — giáo án nhiều phiên bản (`course_plans`: khoá học × số buổi × thời lượng 60 / 90 / 120 phút × đối tượng `moi` / `the-thao` / `nang-khieu` / `khac` — từ 04/12/2026 chỉ chọn được *Chưa chơi thể thao* (`moi`) và *Có năng khiếu thể thao* (`nang-khieu`), hai mã kia chỉ để đọc dữ liệu cũ, nội dung từng buổi `lessons`); giáo án cũ của mỗi khoá được chép thành giáo án đầu tiên. Đội ngũ xem, Quản lý đào tạo sửa.
41. `supabase/migrations/20261224000000_student_reviews.sql` — **đánh giá của học viên** (`student_reviews`, mỗi đăng ký một đánh giá): chất lượng sân, coach, khoá học (1–5 sao) + nhận xét + góp ý; học viên gửi / sửa qua `submit_student_review()` (phải học ít nhất một buổi), xem lại qua `my_student_reviews()`. Quản lý đào tạo + cổ đông xem; Quản lý đào tạo chỉ ghi được cột `review_id` (đăng nhận xét lên trang công khai = chép thành một dòng `reviews`, bảng `reviews` không đổi nên trang Academy không phải sửa).
42. `supabase/migrations/20261225000000_cancelled_session_not_used.sql` — **buổi đã huỷ không trừ vào gói**: `enrollment_used()` bỏ qua điểm danh của buổi có trạng thái *huỷ* (trước đây điểm danh ghi trước khi huỷ vẫn bị đếm, khu học viên hiện "Còn 9/10 buổi", tiến độ 10% dù buổi đã huỷ). Các trang quản lý (hồ sơ / danh sách học viên, trang khoá học, Tổng quan coach, Thống kê, Việc cần xử lý) đếm cùng cách.
43. `supabase/migrations/20261226000000_open_classes_detail.sql` — **trang một lớp trên Academy đủ thông tin**: `list_open_classes()` trả thêm hình thức, học phí (cả khoá + mỗi buổi), phút / buổi, số buổi, số buổi đã dạy, ngày kết thúc, các buổi (ngày giờ, đã dạy), tiền sân / dịch vụ đã gồm, ưu đãi, tên + mã hồ sơ công khai của HLV dạy chính và trợ giảng (`team_profiles`). Cột cũ giữ nguyên; không lộ học viên / SĐT / tiền đã thu. Máy chủ NexusZone đọc ở `mapClass()` (`backend/src/services/coachManager.js` bên pickleball-manager).
44. `supabase/migrations/20261227000000_sports.sql` — **Academy chia theo môn** (04/12): khoá học và bài viết có cột `sport` (pickleball, badminton, table_tennis, tennis, football, volleyball, basketball, padel — cùng mã với NexusZone Play; dữ liệu cũ là pickleball), hồ sơ coach có `sports` (nhiều môn); `list_open_classes()` trả thêm `sport` (theo khoá của lớp). Form khoá học, bài viết, hồ sơ đội ngũ có ô chọn môn. academy.nexuszone.vn dùng các cột này để chia khu `/<môn>`.
45. `supabase/migrations/20261228000000_admin_email_log.sql` — **nhật ký email sang phần mềm Admin** (04/12): `nz_center_get()` trả thêm `email_ready` (Vault đã có `resend_api_key` chưa, không trả khoá) và `email_log` (20 email gần nhất). Web bỏ trang Cài đặt › Thông báo, Tỉ lệ chia & cổ đông và phần tài khoản nhận tiền (chỉ Admin sửa nên không hiện); Phân quyền thành danh bạ có lọc theo vai trò, tìm, xem thêm.
46. `supabase/migrations/20261229000000_move_sample_posts.sql` — **bài viết chỉ sửa ở Coach Manager** (04/12): chép 3 bài mẫu của trang Academy (trước nằm ở database NexusZone, Admin sửa) sang bảng `posts` của trung tâm `trung-muoi`. Từ nay tuyển sinh, khoá học, bài viết do Quản lý đào tạo đăng / sửa / xoá ở đây; phần mềm NexusZone Admin chỉ xem (bản 3.14). Chạy file này **trước** migration `20271204120000_academy_posts_moved.sql` bên pickleball-manager (xoá bản cũ). Chạy lại không trùng bài.
47. `supabase/migrations/20261230000000_admin_payouts.sql` — **chỉ Admin NexusZone đánh dấu đã trả** (04/12): học viên chuyển học phí vào tài khoản doanh nghiệp, nên công ty chuyển tiền cho đội ngũ và đánh dấu *đã trả* trong phần mềm NexusZone Admin (Cổ đông › Lợi nhuận › Chi trả & đối soát, máy chủ gọi `nz_payout_mark`, chỉ khoá máy chủ). `mark_payout` trên web trả lỗi `admin_only`; Quản lý đào tạo vẫn chốt tháng và sửa số (có lý do). Bỏ đánh dấu cần lý do, ghi `split_audit`.
48. `supabase/migrations/20261231000000_coach_plans.sql` — **giáo án riêng của coach** (04/12): bảng `coach_plans` (coach tự viết, chỉ chủ giáo án sửa; Quản lý đào tạo chỉ xem), cột `classes.course_plan_id` / `coach_plan_id`, hàm `set_class_plan` (Quản lý đào tạo chọn giáo án cho khoá — nội dung các buổi chưa dạy đổi theo, buổi đã dạy giữ nguyên), `refresh_coach_plan_topics` (coach sửa giáo án đang dùng → buổi chưa dạy cập nhật). Trigger: giáo án riêng chỉ gắn vào khoá mà chủ giáo án dạy chính (đổi coach chính → về giáo án trung tâm); coach rời trung tâm (xoá `coach_members`) → giáo án bị xoá, khoá đang dùng về giáo án trung tâm. Trang Academy không đổi.
49. `supabase/migrations/20270102000000_class_plan_free.sql` — **Giáo án cá nhân hoá** (04/12): cột `classes.plan_free`; `set_class_plan` thêm tham số `p_free` (bật thì bỏ giáo án trung tâm / riêng, xoá nội dung các buổi chưa dạy — buổi chỉ còn ngày giờ, coach tự quyết nội dung); `class_center_lessons` trả rỗng cho lớp này.
50. `supabase/migrations/20270103000000_coach_hours.sql` — **khung giờ dạy của coach** (04/12): bảng `coach_hours` (giờ nhận dạy hằng tuần theo thứ) và `coach_blocks` (khoá lịch theo ngày: cả ngày hoặc một khoảng giờ, ghi chú). Coach sửa của mình; Quản lý đào tạo xem / sửa của mọi coach; sale xem. Dùng cho Lịch dạy dạng lưới và lọc coach khi Tạo khoá học.
51. `supabase/migrations/20270104000000_team_profile_self.sql` — **coach tự sửa hồ sơ** (05/12): *(không chạy file này — database đã gộp vào Play; chạy bản `20271205100000_academy_team_profile_self.sql` bên repo pickleball-manager)* coach / trợ giảng thêm và sửa hồ sơ `team_profiles` của chính mình (`user_id`); Quản lý đào tạo hết quyền sửa, chỉ xem; trigger giữ `coach_id`, `user_id`, `slug`, `is_head`, `sort` khi sửa từ web; coach tải ảnh hồ sơ vào thư mục `<trung tâm>/doi-ngu/<tài khoản>/` của kho `anh-cong-khai`.
35. `supabase/seed.sql` — nội dung mẫu (chạy lại nhiều lần cũng không sao). Sinh lại bằng `npm run seed:gen`.

### Dữ liệu demo (tuỳ chọn)

- `supabase/demo/goi-hoc-l2t.sql` — 4 gói học theo bảng giá L2T Academy (1:1, 1:2, 1:3, 1:4), thay 3 khoá mẫu cũ. Đây là dữ liệu thật của coach, nên giữ lại.
- `supabase/demo/du-lieu-demo.sql` — dữ liệu GIẢ cho khu quản lý: 9 học viên, 4 lớp, ~40 buổi học (có điểm danh, nhận xét), 8 nhu cầu ở mọi trạng thái, 1 offer chờ xác nhận, sổ thu chi vài tháng. Ngày tháng tính theo hôm nay.
- `supabase/demo/xoa-du-lieu-demo.sql` — xoá sạch dữ liệu demo (mọi dòng có id bắt đầu bằng `dddddddd`), không đụng dữ liệu thật. Chạy trước khi dùng thật.

### Cấu hình Supabase Auth

- **Authentication → Sign In / Providers → Email**: giữ bật **Confirm email**. Lời mời vào đội chỉ được nhận khi email đã xác nhận.
- **Authentication → URL Configuration → Site URL**: đặt `https://coach.nexuszone.vn` và thêm `https://coach.nexuszone.vn/**` vào Redirect URLs (giữ thêm địa chỉ `.vercel.app` cũ trong thời gian chuyển) (cùng tên miền riêng của từng coach nếu có), để link trong thư xác nhận mở đúng trang.

### Tạo tài khoản đăng nhập khu quản lý

1. Supabase → Authentication → Users → Add user → Create new user: nhập email, mật khẩu, bật Auto Confirm User.
2. SQL Editor, thay email rồi chạy (đổi `'owner'` thành `'sale'` cho tài khoản sale):

```sql
insert into public.coach_members (coach_id, user_id, role, display_name)
select c.id, u.id, 'owner', 'Coach Trung Muối'
from public.coaches c, auth.users u
where c.slug = 'trung-muoi' and u.email = 'EMAIL_CUA_BAN';
```

Từ 30/11 mọi người đăng nhập bằng **tài khoản NexusZone** ở `/dang-nhap` (xem *Một cửa đăng nhập* bên dưới). Quản lý đầu tiên: tạo tài khoản NexusZone (trên play.nexuszone.vn) bằng **đúng email** của tài khoản Supabase ở bước trên, xác nhận email, rồi đăng nhập web — web tự nối vào dòng thành viên cũ. Mọi thành viên tiếp theo do **Admin NexusZone** tạo trong phần mềm NexusZone Admin (*Academy & trang công ty → Đội ngũ*, hoặc *Web coach → một coach*).

## Định hướng

- **NexusZone Academy là trung tâm đào tạo — mảng chính.** Trang công khai đứng tên trung tâm. Coach Trung Muối là Coach trưởng, gương mặt đại diện: hiện nổi bật ở cột trái, tab Giới thiệu và có hồ sơ riêng.
- **Coach hợp tác (dạy thuê)** dạy cho trung tâm, nhận 50% học phí buổi mình đứng lớp; học viên và thương hiệu thuộc trung tâm. Mỗi coach có hồ sơ ở tab **Đội ngũ**.
- **Xây thương hiệu cho coach là dịch vụ phụ** coach có thể đặt hàng NexusZone làm riêng (thiết kế, nội dung, web riêng) — không phải mục tiêu của web này.
- Khi lượng học viên vượt sức Coach trưởng và trợ giảng: mở rộng đội ngũ coach hợp tác, có thể thêm cơ sở. Web giữ số liệu (nguồn nhu cầu, tỉ lệ chốt, học tiếp, DUPR tăng, doanh thu) để chứng minh chất lượng đào tạo.

### Hồ sơ trung tâm và hồ sơ coach

- **Trung tâm không có trang hồ sơ riêng trên web** (05/12/2026, chủ sản phẩm): trang Cài đặt › Hồ sơ trung tâm đã bỏ (`/quan-ly/cai-dat/ho-so` chuyển sang Lịch tuyển sinh). Việc đang tuyển sinh bật / tắt **trong từng bài tuyển sinh** (xem Lịch tuyển sinh). Liên hệ, ảnh bìa, giới thiệu, số liệu của trung tâm không còn sửa trên web (dữ liệu cũ vẫn giữ trong database). **Không còn nút "Nhắn Zalo" của trung tâm** ở trang hồ sơ coach, trang cảm ơn, trang thanh toán (chủ sản phẩm 05/12/2026). **Form đăng ký học thử luôn mở**: công tắc chung `accepting_students` đang bật và không còn chỗ tắt trên web. Tên, logo, câu giới thiệu, khu vực do Admin NexusZone sửa; tên và logo hiện ở thanh đầu trang, tiêu đề tab trình duyệt, trang đăng nhập.
- **Coach phụ trách từng buổi** (04/12/2026, thay trang *Đội ngũ › Phân công khoá* đã bỏ — link cũ chuyển về Danh sách khoá học): trang chi tiết khoá học có cột **Coach phụ trách** ở mỗi buổi; người có quyền phân công chọn coach khác ngay ở đó (tự lưu) và buổi đó được ghi **Dạy thay**. Coach chính, trợ giảng và **giáo án** của cả khoá đổi trong popup *Thông tin khoá học* (đổi coach chính áp cho buổi chưa diễn ra; giáo án chọn bằng ô có tìm theo tên, giáo án riêng chỉ hiện của coach chính).
- **Hồ sơ giảng viên** (bảng `team_profiles`; 05/12/2026, chủ sản phẩm): **coach tự viết hồ sơ của mình** ở khu Coach › **Hồ sơ của tôi** (`/coach/ho-so`) — ảnh, tên, chức danh, câu giới thiệu, năm sinh, giới tính, khu vực, môn dạy, giới thiệu, phong cách, điểm mạnh, kinh nghiệm, số liệu; tự bật / tắt **Hiện trên trang công khai** và **Hiện tuổi**. Chưa có hồ sơ thì điền rồi bấm *Tạo hồ sơ*. Coach không tự đổi được dấu **Coach trưởng**, thứ tự hiện và đường dẫn `/doi-ngu/<mã>` (database giữ). **Quản lý đào tạo chỉ xem** ở Đội ngũ › Hồ sơ giảng viên (`/quan-ly/doi-ngu/ho-so`): danh sách bên trái, hồ sơ bên phải, không thêm / sửa / xoá. Trang công khai: `/doi-ngu/<mã>` — thẻ bên trái là **hồ sơ của chính coach** (ảnh, chức danh, tuổi · khu vực, câu giới thiệu, DUPR, môn, số liệu của coach, dòng *Thuộc trung tâm* dẫn về academy.nexuszone.vn, nút đăng ký học thử ghi sẵn tên coach — 05/12, trước đây thẻ này là của trung tâm); bên phải là giới thiệu, phong cách, điểm mạnh, kinh nghiệm. Ảnh bìa trên đầu vẫn lấy từ hồ sơ trung tâm.
- Migration `20261129000000_academy_team_profiles.sql` chép hồ sơ cũ (đang là của Coach Trung Muối) thành hồ sơ Coach trưởng. Sau khi chạy: nhờ Admin NexusZone đổi tên trung tâm thành NexusZone Academy và tải logo (phần mềm Admin).

## Lộ trình

Giao diện (01/12/2026) bám mẫu chủ sản phẩm chọn: khu Quản lý theo Edgrove / Arpeo (menu trái xanh nhạt (03/12: bỏ ô tìm học viên và thẻ buổi đang dạy); thanh trên có đường dẫn, ngày, nút tìm, chuông nhu cầu mới, nút Tạo lịch học; trang chủ: lời chào + câu tóm tắt, thẻ 4 số liệu + biểu đồ buổi dạy 8 tuần, lịch tuần + dòng thời gian hôm nay, điểm danh tuần, sân lúc này, cần xử lý, bảng nhu cầu mới nhất); khu Coach và Học viên theo Tutelo (thanh biểu tượng hẹp + khung trắng bo lớn, tiêu đề to trên thanh trên, nội dung không bọc thẻ; trang chủ Coach: học viên của tôi dạng hàng, lịch dạy dạng thẻ ngày, cột phải xám lớp của tôi + vòng tiến độ tháng; học viên: lịch học dạng thẻ ngày, cột phải buổi tiếp theo, gói của tôi, vòng tiến độ gói; điện thoại có thanh đáy nổi). Chữ Be Vietnam Pro, navy là màu chủ đạo, xanh chanh làm điểm nhấn. Bố cục trang và tính năng giữ như cũ (đặc tả mục 4 và 5).

Biểu tượng trên tab trình duyệt (02/12/2026) là logo NexusZone (`src/app/icon.svg`, ảnh cho màn hình chính iPhone `src/app/apple-icon.png`, cùng file với nexuszone.vn), thay cho logo mặc định của Next.js.

| Đợt | Nội dung | Trạng thái |
|---|---|---|
| 1 | Trang công khai (Giới thiệu, Khoá học, Video, Lịch & sân, Bài viết, Đánh giá — từ 30/11 chuyển sang academy.nexuszone.vn, chỉ giữ hồ sơ coach), form nhu cầu 3 bước, đăng nhập, Tổng quan, Nhu cầu & chốt khoá | Xong |
| 2 | Khoá học & lớp, Lịch dạy, buổi học (điểm danh, nhận xét), Học viên | Xong |
| 3 | Thu chi, offer + VietQR, Thống kê | Xong |
| 4 | Cài đặt, quản lý Nội dung, mời thành viên | Xong |
| 5 | Menu có mục con, Đội ngũ, nhiều vai trò, chia tiền theo buổi, chốt tháng, chi trả, các quỹ, trợ giảng, báo cáo lãi / lỗ | Xong |
| 6 | Bảng giá sân theo khung giờ, Thanh toán mới, hồ sơ có ảnh tải lên và giới thiệu có định dạng | Xong |
| 7 | Web đứng tên trung tâm NexusZone Academy: thẻ trung tâm, tab Đội ngũ, hồ sơ từng coach, Coach trưởng nổi bật | Xong |
| — | Mở rộng đội ngũ coach hợp tác, thêm cơ sở (xem Định hướng) | Chưa làm |

### Chưa làm (cần thêm dịch vụ hoặc tài khoản học viên)

- Zalo tự động: hiện vẫn dùng mẫu tin có nút sao chép.

## Ba khu của web

Một web, một database, ba khu — đăng nhập xong tự vào đúng khu theo vai trò:

| Khu | Đường dẫn | Ai dùng | Có gì |
|---|---|---|---|
| **Học viên** | `/` (trang công khai) + `/hoc-vien` | Khách, học viên | Trang trung tâm, đăng ký học thử; học viên đăng nhập bằng **tài khoản NexusZone** xem lịch học, số buổi còn lại, nhận xét sau buổi, tiến độ kỹ năng, video riêng, báo nghỉ |
| **Coach** | `/coach` | Coach, Trợ giảng | Hôm nay, Lịch của tôi, Điểm danh & nhận xét, Học viên lớp tôi, Lớp của tôi, Thu nhập của tôi (trợ giảng thấy tiền trợ giảng của mình ở đây, kể cả buổi chưa có mức trả) — chỉ phần mình dạy / được phân. Bảng Trợ giảng (mức trả, đã chuyển) chỉ ở khu Quản lý (04/12/2026); `/coach/tai-chinh/tro-giang` chuyển về Thu nhập của tôi |
| **Quản lý** | `/quan-ly` | Quản lý đào tạo, Cổ đông, Sale | Toàn bộ vận hành; Sale chỉ thấy Tuyển sinh (gồm xác nhận tiền) + Thu nhập của tôi |

- Mỗi khu chỉ dùng vai trò thuộc khu đó (`ZONES` trong `src/lib/permissions.ts`): quản lý kiêm coach vào `/coach` thì chỉ thấy lớp / học viên mình dạy (`teachingFor()` trong `src/lib/teaching-data.ts`). Người có vai trò ở cả hai khu có nút **Quản lý / Coach** đầu menu (điện thoại: trang Thêm). Vào nhầm khu thì tự chuyển sang khu của mình.
- Trang khu Coach dùng chung code với khu Quản lý (`src/app/coach/**` chỉ xuất lại trang trong `src/app/quan-ly/**`); `src/proxy.ts` gắn khu đang mở vào request (`x-zone`), link và chuyển hướng lấy gốc khu qua `session.base` / `zoneBase()`.
- **Một cửa đăng nhập, một cách duy nhất** (nút **Đăng nhập** góc trên + chân trang công khai → `/dang-nhap`): ô **tên đăng nhập (hoặc email) + mật khẩu NexusZone** ngay trên trang (có captcha và mã xác thực 2 lớp nếu tài khoản bật). Trình duyệt gửi thẳng sang máy chủ NexusZone (`POST {NEXUSZONE_API_URL}/api/public/auth/academy-login` — mật khẩu không qua máy chủ web này); máy chủ NexusZone trả mã đăng nhập một lần, web đổi lấy phiên (`finishLogin`, `verifyOtp`). Sau đó web xem tài khoản (`currentAccount()` / `homeOf()` trong `src/lib/home.ts`): có trong đội → `/quan-ly` (coach / trợ giảng tự sang `/coach`); còn lại → `/hoc-vien` (lần đầu nhập mã liên kết trung tâm gửi). Email tài khoản NexusZone phải đã xác nhận. Đã đăng nhập mà bấm Đăng nhập lần nữa thì vào thẳng khu của mình. `/hoc-vien/dang-nhap`, `/tham-gia` cũ chuyển về `/dang-nhap`. **Vừa là đội ngũ vừa là học viên** (ví dụ quản lý đào tạo tạo / thêm tài khoản bằng email cá nhân của coach, mà email đó vốn là tài khoản học viên đã liên kết — NexusZone không cho hai tài khoản trùng email nên đây là cùng một tài khoản): vào khu làm việc trước; nút chọn khu có thêm **Học viên** (chỉ hiện khi tài khoản đang là học viên đã liên kết, hàm `am_student()`), khu học viên có nút **Khu làm việc**.
- **Cài đặt chỉ Admin NexusZone sửa** (30/11, phần mềm NexusZone Admin → *Academy & trang công ty → Cài đặt trung tâm*; trên web Quản lý đào tạo chỉ xem, database chặn bằng trigger `guard_center_locked` và quyền bảng): **thông tin trung tâm** (tên, mã, logo, câu giới thiệu ngắn, khu vực), **tài khoản nhận tiền** (`settings.payout`, `settings.collect`), **email thông báo** (`settings.notify`), **tỉ lệ chia & cổ đông** (`split_rules`). Máy chủ NexusZone gọi `nz_center_get`, `nz_center_update`, `nz_split_rule_set`, `nz_split_rule_delete` (`supabase/migrations/20261210000000_admin_only_settings.sql`, kiểm tra: `supabase/tests/admin_only_settings_test.sql`). Giới thiệu dài, số liệu, liên hệ, ảnh bìa, sân, khoá học, mẫu tin, quy định lớp học vẫn do Quản lý đào tạo sửa trên web.
- **Tài khoản đội ngũ — do Admin NexusZone quản lý** (phần mềm NexusZone Admin: Chủ, hoặc nhân viên có quyền Academy; ghi Nhật ký). Đội ngũ không tự đăng ký; **trên web không ai tạo / gỡ / đổi vai trò** — **Đội ngũ › Danh sách** (`/quan-ly/doi-ngu`) liệt kê toàn bộ nhân sự (quản lý đào tạo, cổ đông, coach, sale, trợ giảng, người chờ đăng nhập) với vai trò, tên đăng nhập / email, ngày vào đội, số liệu tháng này theo vai trò; lọc theo vai trò (thay các mục con Coach / Sale / Trợ giảng cũ — `/doi-ngu/sale`, `/doi-ngu/tro-giang` chuyển sang Danh sách đã lọc), tìm, xem thêm. Cài đặt › Phân quyền chỉ còn bảng quyền theo vai trò và cách chia nhu cầu cho sale. Admin: **Tạo tài khoản mới** (họ tên, email thật, tên đăng nhập, mật khẩu, giới tính, vai trò → NexusZone gửi email xác nhận; người đó xác nhận rồi đăng nhập là vào đội, đúng khu), **Thêm tài khoản có sẵn** (tên đăng nhập / email NexusZone của người đó), **Đổi vai trò**, **Gỡ khỏi đội** (mất quyền ngay; tài khoản do trung tâm tạo và không còn ở trung tâm khác thì xoá — đang đứng tên CLB / sự kiện trên Play thì khoá; tài khoản tự có thì giữ). Máy chủ NexusZone gọi các hàm `nz_staff_*` (`supabase/migrations/20261209000000_nexuszone_staff.sql`, kiểm tra: `supabase/tests/nexuszone_staff_test.sql`); lời mời nối theo tài khoản NexusZone (`member_invites.nz_user_id`, nhận ở `accept_invite()`). Thành viên cũ (đăng nhập bằng email + mật khẩu của web) tạo tài khoản NexusZone cùng email rồi đăng nhập lại.

### Khu học viên và đăng nhập bằng tài khoản NexusZone

1. Học viên bấm **Đăng nhập** ở trang chủ → **Đăng nhập bằng tài khoản NexusZone** → sang `play.nexuszone.vn/p/academy-sso` (đăng nhập NexusZone nếu chưa, có captcha / xác thực 2 lớp như thường) → bấm **Tiếp tục**.
2. Máy chủ NexusZone (khoá máy chủ của project này, đặt trên Render) tạo / tìm tài khoản cùng email bên này, ghi mã người chơi vào `app_metadata.nz_user_id`, tạo link đăng nhập một lần và chuyển về `/hoc-vien/vao` (chỉ địa chỉ khai báo ở `COACH_WEB_SITE_URL` / `ACADEMY_LOGIN_ORIGINS` của NexusZone). Web này kiểm tra mã `state` rồi đổi link lấy phiên bằng khoá công khai.
3. Lần đầu: nhập mã liên kết `NZA-XXXX-XXXX` trung tâm gửi (cùng mã dùng cho Play). Đã liên kết trên Play rồi thì vào là thấy ngay.
- Học viên không đọc thẳng bảng nào; mọi thứ qua `my_portal()` — không học phí, SĐT, ghi chú nội bộ. Nhận xét chỉ hiện khi coach để *chia sẻ*; video riêng = video buổi học trong nhận xét + bài tập + video để chế độ *Học viên*.
- **Báo nghỉ**: trước hạn ở Quy định lớp học (*báo nghỉ trước … giờ*), quá hạn thì nhắn coach. Coach thấy "Tự báo nghỉ: lý do" ở trang buổi học; học viên huỷ được trước giờ học.
- Biến môi trường (tuỳ chọn): `NEXUSZONE_WEB_URL` (mặc định `https://play.nexuszone.vn`, link *Quên mật khẩu* / *Tạo tài khoản*), `NEXUSZONE_API_URL` (mặc định `https://api.nexuszone.vn`), `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (mã site Cloudflare Turnstile của NexusZone — bắt buộc khi máy chủ NexusZone bật captcha; thêm tên miền `coach.nexuszone.vn` vào widget Turnstile trên Cloudflare). Bên NexusZone cần `COACH_WEB_SITE_URL` (hoặc `ACADEMY_LOGIN_ORIGINS`) trỏ đúng địa chỉ web này.
- Kiểm tra: `psql -v ON_ERROR_STOP=1 -f supabase/tests/student_portal_test.sql`.

### Khu học viên v2 (mẫu Tutelo) — các trang

Thanh biểu tượng hẹp bên trái; nút ☰ trên cùng mở rộng thanh thành menu có chữ (bấm lại thì thu gọn, nhớ trên trình duyệt — khu Coach cũng vậy); điện thoại: thanh đáy (Tổng quan, Khoá học, Tin nhắn, Lịch học, Thêm).
- **Tổng quan** `/hoc-vien`: chọn coach (⋯: Xem hồ sơ, Đặt lịch, Nhắn tin), lịch rảnh gần nhất của coach dạng thẻ ngày, cột phải: gói của tôi, vòng tiến độ, chuỗi tuần học, buổi tới. Đường dẫn cũ `/hoc-vien?tab=…` tự chuyển sang trang mới.
- **Khoá học** `/hoc-vien/khoa-hoc`: *Khoá của tôi* (đang học / hoàn thành / giờ đã học / buổi còn lại, từng buổi có điểm danh), *Tìm khoá học* (tìm, xem lớp đang tuyển, **Đặt chỗ**), *Chứng nhận* (khoá tốt nghiệp → trang in / lưu PDF), *Video*.
- **Giảng viên** `/hoc-vien/giang-vien`: tìm, sắp xếp (DUPR / kinh nghiệm / tên), **Đã lưu** (lưu trên trình duyệt). Hồ sơ `/hoc-vien/giang-vien/<mã>`: giới thiệu, điểm mạnh, kinh nghiệm, giờ rảnh gần nhất + form **Đặt lịch**, **Nhắn tin**.
- **Đặt lịch = gửi yêu cầu**: chọn khung giờ (hoặc lớp), ngày muốn bắt đầu, ghi chú (SĐT nếu trung tâm chưa có) → tạo nhu cầu ở Tuyển sinh (nguồn *Khu học viên*) và một tin nhắn cho coach / trung tâm; sale gọi xác nhận học phí rồi xếp lớp như thường. Không tự tạo buổi, không trừ gói. Tối đa 5 yêu cầu / ngày.
- **Tin nhắn** `/hoc-vien/tin-nhan`: trò chuyện với trung tâm (sale + quản lý đào tạo trả lời) hoặc riêng từng coach; tin mới tự hiện (hỏi máy chủ 3 giây/lần); Enter gửi, Shift + Enter xuống dòng; chưa đọc hiện chấm đỏ và số trên chuông. Giới hạn 20 tin / phút.
- **Lịch học** `/hoc-vien/lich`: *Tuần này* (lịch 7 cột, chuyển tuần), *Sắp diễn ra* (báo nghỉ / đi học lại), *Lịch sử* (điểm danh).
- **Tiến trình** `/hoc-vien/tien-trinh`: giờ đã học, chuỗi tuần, trung bình / tuần, DUPR; biểu đồ 12 tuần; mục tiêu buổi / tuần (tự đặt, lưu trên trình duyệt); kỹ năng; nhận xét của coach.
- **Cài đặt** `/hoc-vien/cai-dat`: *Hồ sơ* (sửa trên NexusZone Play), *Thông báo* (bật / tắt email nhắc lịch), *Giao diện*, *Dữ liệu* (tải JSON ở `/hoc-vien/du-lieu`).
- **Trợ giúp** `/hoc-vien/tro-giup`: hướng dẫn nhanh, câu hỏi thường gặp, form hỏi trung tâm (thành tin nhắn).

**Đội ngũ trả lời**: mục **Hỗ trợ** (nhóm *Trung tâm* trên menu khu Quản lý) — tab **Mới** / **Đã xử lý** (bấm ✓ *Đã xong* hoặc kéo thả cuộc trò chuyện sang tab kia; học viên nhắn mới thì tự quay lại *Mới*); Enter gửi, Shift + Enter xuống dòng; tin mới tự hiện (trang hỏi máy chủ 3 giây/lần, không cần F5) — **hai hộp thư tách riêng**: khu Quản lý (`/quan-ly/tin-nhan`) chỉ có tin học viên gửi *trung tâm* (sale + quản lý đào tạo trả lời); khu Coach (`/coach/tin-nhan`) chỉ có tin học viên gửi riêng coach đó — quản lý đào tạo cũng không đọc được (database chặn, `20261213000000_chat_private.sql`). Quyền `tin-nhan`. **Lịch rảnh 1-1** có thêm ô *Coach*: giờ rảnh gắn coach chỉ hiện ở hồ sơ coach đó.

**Giao diện tuỳ chỉnh** (cả ba khu; khu Coach / Quản lý ở trang *Thêm*, học viên ở Cài đặt › Giao diện): Sáng / Tối / Theo máy, 5 màu chủ đạo hoặc màu riêng, nền ngả theo màu, bo góc (tròn / vừa / vuông), mật độ (thoáng / gọn), giảm chuyển động. Lưu trên trình duyệt (`localStorage` khoá `nz-giao-dien`), áp trước khi vẽ trang bằng thuộc tính `data-*` trên `<html>` (`src/lib/appearance.ts`, biến màu trong `src/app/globals.css`). Mặc định vẫn là bản sáng navy.

### Trang Tổng quan khu Quản lý (02/12/2026)
- **Lịch dạy sắp tới** (đang diễn ra + 14 ngày tới, dạng thẻ như NexusZone Play): khối ngày màu bên trái, tên lớp / buổi, trạng thái (*Đang diễn ra* / *Đang nhận đăng ký* / *Sắp diễn ra*), giờ, sân, hình thức học (lớp cố định, kèm 1-1, buổi lẻ, học thử, học bù), HLV phụ trách, số học viên / sĩ số.
- **Tài chính tháng này**: thu, chi (Sổ thu chi), số dư quỹ (Các quỹ; không có quyền xem quỹ thì là thu − chi của tháng).
- **Nổi bật tháng này** (03/12/2026: thẻ có vạch xanh chanh + "Bảng xếp hạng →", 3 ô nền xám đánh số, giá trị đậm bên phải, trống là "—"): HLV dạy nhiều / ít buổi nhất, khoá được đăng ký nhiều / ít nhất (đăng ký mới trong tháng), HLV được yêu thích nhất (sao trung bình học viên chấm ở Lịch học › Lịch sử).
- **Việc cần xử lý**, **Sinh nhật** 30 ngày tới (học viên + đội ngũ; đội ngũ tự điền ngày sinh ở trang *Thêm*), **Nhu cầu mới nhất**.

### Lịch và Lớp (02/12/2026)
- **Lịch › Lịch dạy** `/quan-ly/lich-day`: toàn bộ buổi dạy của mọi coach, trình bày như *Lịch chơi* của NexusZone Play — số liệu (buổi tháng này, 7 ngày tới, đang diễn ra, chưa điểm danh), xem **Danh sách** (nhóm Đang diễn ra / Sắp diễn ra / Đã xong), **Ngày**, **Tuần** (lịch giờ + giờ rảnh), **Tháng**; lọc coach, trạng thái, tìm theo lớp / sân / coach. Lịch rảnh 1-1, Điểm danh, Lịch của tôi và trang từng buổi vẫn mở được từ đây (không còn là mục menu riêng).
  - (03/12/2026) Kiểu **Danh sách** theo dõi theo **khoá học**: mỗi lớp một thẻ — buổi tới, tiến độ *x/N buổi*, HLV, số học viên; nhóm *Đang diễn ra* (đã qua ít nhất 1 buổi), *Sắp diễn ra* (chưa qua buổi nào), *Đã xong* chỉ khi đã qua **hết** các buổi của khoá. Buổi học thử 14 ngày tới hiện riêng. Bỏ dòng "Giờ rảnh hằng tuần / Lịch rảnh 1-1" cuối trang. (03/12/2026, sau) Tách lại *Sắp diễn ra*: khoá chưa tới buổi đầu không còn nằm trong *Đang diễn ra*. Lịch dạy đo theo **khoá**: số liệu *Khoá học tháng này* · *Buổi học tháng này* · *Sắp khai giảng* · *Chưa điểm danh*. Xem **Tháng** chỉ hiện buổi của tháng đang xem (ô ngày tháng khác để trống).
- **Trang khoá học** `/quan-ly/khoa-hoc/<khoá>` (nhận xét: danh sách buổi có nhãn *N chưa nhận xét*, popup điểm danh hiện từng học viên có mặt *Đã nhận xét* kèm lời nhận xét / *Chưa nhận xét* và dòng tổng *Nhận xét: x/y* — khớp với việc cần xử lý *Buổi đã dạy chưa nhận xét đủ*, 04/12/2026) (03/12/2026 — gộp flow tạo lịch → lịch → thêm học viên → điểm danh vào 1 trang): số liệu *Tiến độ* · *Buổi tới / Đang dạy* · *Có mặt* · *Học phí khoá học / học viên*; thẻ **Học viên** (còn x/N buổi, người chốt, trạng thái; ⋯ mở popup sửa học phí / số buổi / người chốt, cho nghỉ khoá); **Buổi học & điểm danh** mỗi buổi một dòng (buổi, ngày giờ, nội dung, số check in / vắng / nghỉ phép / chưa điểm danh, buổi hôm nay tô xanh). Mọi thao tác mở bằng **popup** trên cùng trang (`?dd=`, `?sua=`, `?them=1`, `?hv=`, `?info=1`, `?buoi=1`, `src/components/popup.tsx`): *Điểm danh* (Check in / Vắng mặt / Nghỉ có phép, QR, Hoàn tất buổi, Nhận xét), *Sửa buổi* (ngày giờ, sân, nội dung, người dạy, trợ giảng, Huỷ buổi, Huỷ do mưa · dời buổi), *Thêm học viên* (có sẵn hoặc mới + người chốt), *Sửa thông tin*, *Thêm buổi*; **Xoá khoá học** cuối trang. **Khu Coach** (`/coach/khoa-hoc/<khoá>`) là màn hình dạy học: điểm danh, QR, **Nhận xét học viên**. **Khu Quản lý** là màn hình tổng hợp: trung tâm **điểm danh hộ coach** (popup ghi rõ) nhưng **không nhận xét** học viên — nút Nhận xét và QR chỉ có ở khu Coach, `saveFeedback` từ chối nếu không ở khu Coach (03/12/2026). Trang buổi `/quan-ly/lich-day/<buổi>` của khoá chuyển về trang khoá học (mở sẵn popup điểm danh), chỉ còn dùng cho **Nhận xét** (`?nx=1`), buổi học thử / học bù riêng và trợ giảng.
- **Dời buổi** (03/12/2026): thứ tự buổi theo ngày giờ, **nội dung và buổi tặng gắn với thứ tự** (dời buổi 1 ra sau buổi 9 thì buổi đó thành buổi 9 và nhận nội dung buổi 9; buổi đầu mới thành Buổi 1 với nội dung buổi 1) — `renumberSessions()` trong `src/lib/teaching.ts`, áp khi dời, thêm buổi, huỷ do mưa. **Không cho dời trùng giờ** với buổi khác của lớp hoặc của người dạy (báo lỗi trong popup). Khoá đã bị dời lệch trước bản này: trang khoá học báo *Thứ tự buổi đang lệch* / *Trùng giờ* và có nút **Sắp xếp lại thứ tự buổi**.
- **Nút quay lại** (03/12/2026, `src/components/back-button.tsx`): mọi trang trong khu Quản lý, Coach, Học viên (trừ trang chủ của khu) có nút ‹ đầu thanh trên (điện thoại: đầu thanh trên cùng). Đi từ trang khác trong web tới thì quay lại đúng trang trước; mở thẳng bằng link thì lên trang cha theo đường dẫn. Đường dẫn trên thanh trên chỉ hiện *Nhóm / Trang* (ví dụ Tổng quan / Hôm nay, không hiện tên trung tâm); tên nhóm bấm được.
- **Lịch dạy dạng lưới coach × giờ** (04/12/2026, chủ sản phẩm — theo màn "Đặt lịch theo sân") `/quan-ly/lich-day`: trên cùng là **tháng / năm** (bấm để chọn ngày bất kỳ) và **dải 7 ngày** (nút ‹ › chuyển 7 ngày về quá khứ / tương lai; điện thoại cuộn ngang), mặc định mở **hôm nay**. Bên dưới mỗi dòng là **một coach** (vai trò Coach / Quản lý đào tạo), cột là giờ 5:00–24:00 (ô 30 phút, cuộn ngang, tự cuộn tới giờ hiện tại), có **vạch giờ hiện tại**. Màu: **đỏ** = buổi đang dạy (bấm mở buổi), **xám** = coach khoá lịch (ngoài khung giờ dạy hoặc ngày nghỉ đã khoá), **trắng** = trống. Coach chưa khai báo khung giờ thì coi như trống cả ngày (dòng ghi *Chưa khai báo giờ dạy*). Tab **Danh sách khoá** giữ danh sách khoá Đang diễn ra / Sắp diễn ra / Đã xong và buổi học thử; bỏ các kiểu xem Ngày / Tuần / Tháng và ô số liệu cũ. **Khung giờ dạy** `/coach/lich-day/khung-gio` (khu Coach › Lịch dạy — **chỉ coach tự khai báo**, khu Quản lý không có trang này: `/quan-ly/lich-day/khung-gio` chuyển về Lịch dạy, chủ sản phẩm 05/12): lưới thứ × giờ (5h–24h) — khung nhận dạy là ô viền màu chủ đạo có nút xoá, ngoài khung là xám; thêm khung cho nhiều thứ một lần (giờ chọn từ danh sách dạng 24 giờ, bước 30 phút); **Khoá lịch theo ngày** (cả ngày hoặc từ – đến, ghi chú). **Tạo khoá học** chỉ hiện coach **trống ở mọi buổi** đã xếp (trong khung giờ dạy, không khoá, không trùng buổi đang dạy trong 200 ngày tới) và ghi rõ coach nào đang bị ẩn.
- **Lịch › Tạo khoá học** (03/12/2026, trước là Tạo lịch dạy — tạo cả khoá N buổi, không tạo buổi lẻ) `/quan-ly/lich-day/tao`: *Lớp cố định* hoặc *Lịch dạy lẻ*; chọn **Khoá học** (Cơ bản, Sửa lỗi, Nâng cao, Luyện cú quả, Luyện đánh giải, Lớp Kids), **Hình thức học** (1:1 … 1:4, Lớp ghép) và số thứ tự → **mã lớp tự điền** (`Cơ bản_1:1_K01`, số thứ tự tự gợi ý số kế tiếp). Các buổi: chọn thứ + khoảng ngày để điền sẵn N buổi, bấm từng ngày trên lịch để thêm / bỏ, chỉnh ngày và giờ từ – đến **từng buổi** trong bảng. Lớp tạo **sau khi đã chốt với học viên** (đủ người theo hình thức học, đã thống nhất lịch book sân) nên bắt buộc đủ: sân, thời lượng / buổi, số buổi, coach dạy chính, học phí và đủ số buổi trên lịch — thiếu thì nút Tạo lớp khoá và ghi rõ còn thiếu gì. **Học phí** (mỗi học viên): học phí theo buổi tự điền theo **Cài đặt → Giá dạy** (khoá học × hình thức × thời lượng, sửa tay được), học phí theo khoá = buổi × số buổi; **Ưu đãi**: *Giảm % học phí* (10% hoặc Khác — tự nhập %) hoặc *Tặng thêm buổi* (nhập số buổi; bảng buổi học có thêm các dòng "Tặng · chỉ tiền sân": coach dạy miễn phí, không chia tiền, học viên trả tiền sân). Tick **Bao gồm tiền sân** để cộng tiền thuê sân (theo bảng giá sân, mọi buổi kể cả buổi tặng, chia đều số học viên) vào **Tổng học phí**; giá dạy đã gồm tiền sân (mặc định lớp ghép) thì tự tính, không cần tick. Bỏ ô sĩ số (theo hình thức học), "Hiện ở lớp đang tuyển", "Lớp đặc thù" và khối "Học 1-1 theo giờ rảnh". Mục **Học viên** (03/12/2026) ngay trong form: một dòng chip + nút *Thêm học viên* mở popup chọn học viên có sẵn / nhập học viên mới (họ tên, SĐT, giới tính) + người chốt; bấm Tạo là ghi danh luôn (`src/components/class-students.tsx`). Nút **Tạo khoá học** ở thanh trên cùng. **Xoá khoá học** (trang lớp, cuối cột phải): chỉ khi chưa dạy buổi nào, chưa điểm danh, chưa có thu chi / chi trả trợ giảng gắn lớp — xoá luôn các buổi và danh sách học viên của lớp; đã phát sinh thì đổi trạng thái *Đã huỷ*. (03/12/2026) Sửa lỗi chọn ưu đãi *Tặng thêm buổi* thì lớp được tạo nhưng không có buổi nào; nay nếu tạo buổi lỗi thì lớp không được tạo và báo lỗi. **Danh sách khoá học** (đổi tên từ Danh sách lớp, 03/12/2026) có ô tìm theo tên khoá, khoá học, sân, coach + lọc coach; nhiều coach thì chia nhóm theo coach. Tab: **Đang diễn ra** (đã học buổi đầu), **Sắp diễn ra** (chưa tới buổi đầu), **Đã kết thúc** (chọn tay hoặc tự chuyển khi đã qua hết các buổi), **Đã huỷ** — `classPhase()` trong `src/lib/teaching.ts`; ô Trạng thái của lớp bỏ lựa chọn "Sắp diễn ra". Trang lớp và Danh sách lớp bỏ *Sĩ số tối đa*, tab / nhãn *Đang tuyển* và ô *Lớp đặc thù* (03/12/2026; dữ liệu cũ giữ nguyên, không sửa trên web). **Đang tuyển sinh** (03/12/2026, bật lại): trang lớp › *Sửa thông tin* có ô *Đang tuyển sinh* — bật thì lớp (trạng thái Sắp / Đang diễn ra) hiện ở trang **Tuyển sinh** của Academy với ngày khai giảng, lịch, học phí, sĩ số, HLV, trợ giảng (hàm `list_open_classes`); dòng dưới tên lớp ghi *Đang tuyển sinh trên Academy*. Trang **Đào tạo** của Academy là chuyện khác: hiện các mẫu khoá bật *Đang hiện trên trang chủ*.
- **Cài đặt › Giá dạy** `/quan-ly/cai-dat/gia-day`: bảng học phí 1 buổi / 1 học viên theo Khoá học × Hình thức học × Thời lượng, cột "Đã gồm tiền sân" (mặc định với lớp ghép).
- **Tài chính** (03/12/2026) gom còn 3 mục, chuyển trang bằng hàng tab (`src/components/fin-tabs.tsx`): **Thu chi** (*Sổ thu chi · Chờ xác nhận · Công nợ học viên · Thanh toán*) · **Bảng lương** (*Chia tiền tháng · Bảng công · Chi trả · Trợ giảng*; 04/12/2026 đổi tên từ *Chia tiền & chi trả* và nhận *Bảng công* chuyển từ Đội ngũ sang `/quan-ly/tai-chinh/bang-cong` — số buổi đã dạy, giờ, dạy thay, trợ giảng theo người trong tháng; link cũ `/quan-ly/doi-ngu/bang-cong` chuyển hướng) · **Báo cáo** (*Lãi / lỗ · Các quỹ · Phần của tôi* — tab nào không có quyền thì ẩn). *Thu nhập của tôi* chỉ còn hiện với người không có quyền tài chính chung (sale); Quản lý đào tạo xem ở khu Coach. Đường dẫn các trang giữ nguyên.
- **Đào tạo** (03/12/2026, trước là *Lớp & khoá học*; là **nhóm lớn trên menu** ngang *Hằng ngày* / *Kinh doanh* / *Trung tâm*, mỗi mục một dòng): **Khoá học** (thông tin hiển thị trên trang chủ: tên, mô tả, dành cho ai, mục tiêu sau khoá, thời lượng mỗi buổi theo size lớp 1:1 – 1:4 tick 60 / 90 / 120 phút, danh sách *Nội dung / kỹ thuật được học*: bấm các kỹ năng tạo sẵn để thêm / bỏ, thiếu thì gõ rồi bấm *Thêm kỹ năng*; bỏ tab Cam kết / Kết quả và các ô giá, sân, số buổi; danh sách bên trái không đếm số lớp) · **Chi phí đào tạo** (gộp trang Lớp cũ: bảng nhập mức giá + *Bảng học phí theo khoá học* khoá × size lớp + Chi phí dịch vụ; `/quan-ly/lop` chuyển hướng về đây) · **Giáo án** (trái: các khoá học; phải: thẻ giáo án của khoá, trong thẻ chọn **10 / 20 / 30 buổi** — nội dung khác nhau, **120 phút** (gốc) hoặc **90 / 60 phút** (nội dung ít hơn, có nút chép từ bản 120 phút để rút gọn), và **đối tượng** — mẫu là *chưa chơi thể thao*; chấm • là lựa chọn đã có giáo án; bấm Lưu là tạo / ghi đè; giáo án mẫu 120 phút ít buổi nhất được chép sang khoá học để trang công khai hiện; khi Tạo lịch dạy, các buổi lấy nội dung theo giáo án cùng thời lượng và số buổi gần nhất) · **Thư viện giảng dạy**.
- **Giáo án riêng của coach** (04/12/2026): coach hợp tác tự xây giáo án ở khu Coach › Lớp của tôi › **Giáo án của tôi** (`/coach/giao-an`: danh sách có tìm + lọc Đang dùng / Chưa dùng / theo khoá học, soạn từng buổi, *Chép từ giáo án trung tâm*, xoá). Duyệt nội dung làm ngoài hệ thống. Quản lý đào tạo xem ở Đào tạo › Giáo án › tab **Giáo án của coach** (trái: danh sách coach tìm theo tên / email / tên đăng nhập; phải: giáo án của coach đó có tìm + lọc; bấm để xem chi tiết, không sửa) và quyết giáo án cho từng khoá ở popup **Thông tin khoá học** (trang khoá học) hoặc khi **Tạo khoá học** (ô Giáo án: mặc định giáo án trung tâm đúng số buổi, hoặc một bản giáo án trung tâm, hoặc giáo án riêng của coach dạy chính). Người dạy thay chỉ thấy nội dung buổi mình dạy. Không ảnh hưởng tiền; trang Academy vẫn chỉ hiện chương trình chung của khoá học. Quyền `giao-an-rieng` (mặc định vai trò Coach).
- **Lọc giáo án theo khoá** (04/12/2026): ô Giáo án ở *Tạo khoá học* và popup *Thông tin khoá học* chỉ hiện giáo án **đúng khoá học, thời lượng mỗi buổi và số buổi** (số buổi tính học phí) — giáo án trung tâm và giáo án riêng của coach dạy chính; không có cái nào khớp thì báo *Hiện không có giáo án phù hợp với khoá học này* kèm link tạo giáo án. Giáo án chưa lưu hình thức học (1:1…1:4) nên chưa lọc theo hình thức. Lựa chọn cuối **Giáo án cá nhân hoá**: khoá chỉ có ngày giờ các buổi, không có nội dung soạn sẵn (dòng buổi ghi *Nội dung do coach chủ động*).
- **Thư viện giảng dạy** (04/12/2026): hai mục con **Video** (`/quan-ly/noi-dung`) và **Bài viết** (`/quan-ly/bai-viet`, đăng lên academy.nexuszone.vn) — Bài viết không còn ở nhóm Kinh doanh. **Nhu cầu** (`/quan-ly/nhu-cau`, 04/12/2026): mỗi trạng thái (Mới, Đã liên hệ, Hẹn học thử, Chờ đóng tiền, Đã chốt, Danh sách chờ, Không thành) là **một tab** (`?cot=`, kèm số lượng) — mỗi lúc chỉ một bảng, trang không bị dài. Máy tính: bảng rộng cả trang Họ tên · Điện thoại · Khoá học · Giờ rảnh · Phụ trách · Học thử / ghi chú · Đã chờ (`LeadRow` trong `src/components/lead-card.tsx`); điện thoại: cùng tab, danh sách thẻ.
- **Lịch tuyển sinh** (Tuyển sinh › Lịch tuyển sinh, `/quan-ly/lich-tuyen-sinh`, 04/12/2026; chỉ Quản lý đào tạo): soạn thông báo tuyển sinh từng đợt — tiêu đề ("Tháng 12/2026 … dự kiến tuyển sinh các khoá sau"), tháng, môn, giới thiệu ngắn, dòng **học phí** (mặc định "Học phí: inbox hotline phòng tuyển sinh") + **hotline**, **ảnh tuyển sinh**, và **bảng lịch**: STT · Ngày · Thứ (tự tính) · Bắt đầu · Kết thúc · Khoá học · Size lớp · Sân học dự kiến · Coach phụ trách (chọn từ khoá học, sân, hồ sơ đội ngũ; *Thêm dòng* chép dòng trước). Mỗi bài có công tắc **Đang tuyển sinh** (05/12/2026, thay nút Lưu nháp / Đăng lên trang chính / Gỡ về nháp): bật + Lưu thì bài hiện ở mục Tuyển sinh của academy.nexuszone.vn, tắt thì chỉ đội ngũ thấy. Trang Academy chỉ hiện bài của tháng này trở đi, nên bài của tháng đã qua tự ẩn dù công tắc còn bật. Danh sách ghi trạng thái: *Đang tuyển sinh*, *Đã hết hạn* (bật nhưng tháng đã qua), *Đã đóng* (tắt sau khi từng đăng), *Nháp*. Hotline của bài mới lấy theo bài gần nhất. Bảng `admission_plans` (migration `20270101000000_admission_plans.sql`), ảnh ở kho `anh-cong-khai`.
- **Chi phí đào tạo** (bảng *Học phí theo khoá học* đứng đầu trang — 04/12/2026; 03/12/2026, trước là Giá dạy; Lớp & khoá học › Chi phí đào tạo, `/quan-ly/cai-dat/gia-day`): mỗi mức giá chọn **nhiều khoá học cùng lúc** (ví dụ Cơ bản + Sửa lỗi cùng giá) × một hình thức lớp, học phí **1 giờ / học viên**, tick các mục **đã gồm** (Bóng, Tiền sân, Nhặt bóng, Trợ giảng — 03/12 bỏ Nước); bảng **Chi phí dịch vụ** (đồng / buổi / học viên) để báo giá thêm khi khoá không gồm. Tạo lịch dạy: học phí buổi = giá 1 giờ × thời lượng buổi; mục *Dịch vụ thêm* tick để cộng vào tổng. **Lớp** `/quan-ly/lop`: hình thức lớp 1:1 – 1:4 + bảng học phí khoá học × hình thức. Danh sách lớp đã mở chuyển sang **Lịch › Danh sách lớp** (bỏ bảng *Theo coach*). Menu Học viên bỏ mục DUPR (trang vẫn mở được ở `/quan-ly/hoc-vien/dupr`). **Thêm nhu cầu** mở **popup** (đóng bằng ✕ / Huỷ, vẫn ở bảng) với đúng form chuẩn 3 bước như form công khai (thêm ô Nguồn, có *Hotline*). Form đăng ký học (công khai + popup) bỏ các câu riêng pickleball: *Đã chơi pickleball bao lâu*, *DUPR*, *DUPR ID* (03/12; nhu cầu cũ đã có vẫn hiện trong chi tiết); "Bạn biết coach qua đâu" → "Bạn biết trung tâm qua đâu"; bảng nhu cầu mỗi cột là một thẻ có chấm màu trạng thái, các cột cao bằng nhau; thẻ nhu cầu gọn 2–3 dòng (tên + thời gian — đỏ khi quá 24 giờ, khoá · giờ rảnh, một dòng trạng thái nhỏ: học thử / nhắc lại / lý do); *Danh sách chờ* và *Không thành* là hai nút cạnh bộ lọc, bấm mới mở danh sách. Cột *Đã chốt* giữ nhu cầu cho tới khi học viên **đã được xếp lớp và đã học (có mặt) ít nhất 1 buổi** — lúc đó rời bảng (đã ở mục Học viên; cuối cột có link "N người đã vào lớp và đi học · xem ở Học viên"). **Menu Tuyển sinh** (03/12) chỉ còn *Nhu cầu* và *Form đăng ký* (Học thử, Danh sách chờ đã có trên bảng; trang cũ vẫn mở được bằng link). **Học thử ngay trên nhu cầu**: thẻ hiện *Học thử 05/12 · 18:00* / *Chờ xác nhận học thử* / *Đã học thử* / *Không đến học thử*; chi tiết có mục *Buổi học thử* với nút **Đã học xong**, **Không đến** (ghi trạng thái buổi + dòng nhật ký) và **Đã thu phí học thử**; đặt lịch học thử vẫn ghi nhật ký *Hẹn học thử …*.
- **Lớp & khoá học** (02/12/2026) gồm: **Lớp** — trên cùng là *Hình thức lớp* 1:1, 1:2, 1:3, 1:4 (số học viên, số lớp đang mở, khoảng giá dạy; Quản lý đào tạo điền mô tả, dành cho ai, ghi chú — lưu `coaches.settings.class_formats`); **Khoá học** (trước là Gói buổi, `/quan-ly/cai-dat/mau-khoa`) — thông tin các khoá Cơ bản, Sửa lỗi, Nâng cao, Lớp học ghép, Lớp luyện cú quả, Lớp luyện đánh giải, Lớp Kids (nút *Tạo … khoá còn thiếu*; Lớp học ghép đã gồm tiền sân); **Giáo án** `/quan-ly/giao-an` — mục riêng, chọn khoá học rồi sửa nội dung từng buổi (`courses.curriculum`); **Thư viện giảng dạy** `/quan-ly/noi-dung` — video giảng dạy. **Bài viết** (04/12/2026) là mục riêng ở nhóm *Kinh doanh* (`/quan-ly/bai-viet`, link cũ `/quan-ly/noi-dung?tab=bai-viet` chuyển về đây): viết / sửa / đăng bài lên trang chủ và mục Bài viết của academy.nexuszone.vn (bài Admin NexusZone đăng trong phần mềm Admin cũng hiện ở đó). Bỏ mục **Gói đã mua** khỏi menu Học viên (03/12/2026; `/quan-ly/hoc-vien/goi` chuyển về danh sách học viên — gói của học viên xem ở hồ sơ học viên và trang khoá học). Khu học viên › Cài đặt có nút **Lấy điểm DUPR từ NexusZone** (theo DUPR ID trong hồ sơ Play, báo rõ lý do nếu chưa lấy được). Nút này và *Lấy điểm mới nhất* ở Học viên › DUPR gọi `api.nexuszone.vn/api/public/auth/academy-dupr` **từ trình duyệt** (như trang đăng nhập) vì tường lửa Cloudflare (Bot Fight Mode) chặn yêu cầu từ máy chủ Vercel (403); lần tự lấy điểm phía máy chủ (khi lưu DUPR ID, khi gắn mã) vẫn thử nhưng có thể bị chặn. **Gửi điểm sang NexusZone Play (03/12/2026):** nhập file thành viên club DUPR ở Học viên › DUPR xong, trình duyệt gửi tiếp điểm theo DUPR ID (không tên) tới `api.nexuszone.vn/api/public/auth/academy-dupr-roster` kèm phiên đăng nhập; máy chủ NexusZone kiểm người gửi là Quản lý đào tạo (`nz_dupr_ids`) rồi ghi vào bảng điểm chung, nên trang người chơi play.nexuszone.vn và các CLB trên Play có cùng điểm mới. Dưới form hiện thêm một dòng kết quả gửi; gửi không được thì việc nhập file ở Academy vẫn xong. Không cần migration bên Academy.
- **Lớp & khoá học › Lớp** (phần dưới) để quản lý và thống kê: bảng theo coach (lớp đang dạy, buổi đã dạy / tổng, học viên đang học, tỉ lệ có mặt), lọc theo coach, thẻ từng lớp có số buổi, sĩ số, tỉ lệ có mặt. Link cũ `/quan-ly/khoa-hoc?them=1` chuyển sang Tạo lịch dạy.

### Danh sách học viên (02/12/2026)
Cột: học viên · năm sinh · giới tính · SĐT · khu vực (của học viên; chưa có thì lấy từ nhu cầu ban đầu) · lớp đang học · coach phụ trách (coach chính của lớp) · **đã học** (buổi đã dùng / số buổi của gói, ví dụ 3/10) · **trình độ** (coach chấm đầu khoá → cuối khoá, thang 1.0–5.5, kèm mức tăng) · học gần nhất. Coach chấm trình độ ở trang học viên › Khoá học › *Chấm trình độ đầu / cuối khoá*. Lọc theo **mã lớp** và **coach phụ trách** (04/12/2026), cùng ô tìm. Tab trạng thái: **Đang học · Đã tốt nghiệp · Bảo lưu · Đã nghỉ**. Form **Thêm học viên** và popup **Sửa** dùng chung các ô: Họ tên · Ngày sinh · Giới tính / Điện thoại · Khu vực · Trình độ đầu vào / Lớp · **Người giới thiệu** · **Saler** (người chốt, chỉ hiện tên); popup Sửa thêm Trạng thái, Ghi chú. Người giới thiệu chọn thành viên đội (gợi ý) hoặc gõ tên người ngoài; có người giới thiệu thì họ nhận 2% học phí mỗi buổi, Saler còn 8% (bỏ trống: Saler nhận đủ 10%). Đổi lớp trong popup chỉ khi học viên chưa học buổi nào ở lớp đang xếp. Form không còn DUPR ID (nhập ở Học viên › DUPR). Mỗi dòng có **Sửa** (popup, lưu xong vẫn ở danh sách, đóng bằng ✕) và **Xoá** (hỏi lại trước khi xoá; xoá luôn gói, điểm danh, nhận xét — tiền đã thu vẫn giữ trong Sổ thu chi). Chi tiết nhu cầu (Tuyển sinh) có **Sửa thông tin** và **Xoá nhu cầu**.

### Thông báo tin nhắn, Cần xử lý, Bảng xếp hạng (02/12/2026)
- Số tin nhắn chưa đọc hiện đỏ cạnh mục **Hỗ trợ** (menu khu Quản lý, thanh biểu tượng khu Coach, khu học viên) và trên nút tin nhắn ở thanh trên; điện thoại: chấm đỏ trên *Thêm*. Trang tự làm mới 10 giây/lần khi có tin mới.
- **Cần xử lý** chỉ hiện nhóm đang có việc; không có việc tồn thì ghi "Không còn việc tồn". Từ 04/12/2026 là **nút chuông nhỏ có số việc** cạnh *Thêm nhu cầu* ở trang **Tổng quan**: bấm mở popup liệt kê việc theo nhóm (mỗi nhóm một khung riêng có tiêu đề, số việc), mỗi việc có nút **Chi tiết** dẫn tới đúng chỗ cần xử lý. Menu Tổng quan chỉ còn một mục; link cũ `/quan-ly/can-xu-ly` mở thẳng popup. Chuông "nhu cầu mới" trên thanh trên đã bỏ (số nhu cầu mới vẫn hiện ở mục Tuyển sinh trên menu).
- **Nổi bật tháng này** (Tổng quan) và **Thống kê › Bảng xếp hạng** `/quan-ly/thong-ke/xep-hang`: Dạy nhiều nhất (số khoá đứng lớp, buổi), Khoá dạy nhiều nhất (số lớp), HLV được yêu thích nhất (sao trung bình) — Tổng quan hiện top 3, trang xếp hạng hiện đủ và xem được tháng trước.

## Menu khu quản lý

Menu trái chia 3 nhóm: **Hằng ngày** (Tổng quan, Lịch, Học viên, Lớp & khoá học), **Kinh doanh** (Tuyển sinh, Tài chính, Thống kê), **Trung tâm** (Đội ngũ, Cài đặt). Bấm một mục để mở các mục con; trên điện thoại, mục con là dải tab ngang đầu trang. Khai báo menu ở `src/lib/menu.ts`; mục con chưa có trang hiện "Sắp có".

## Vai trò và quyền

Một người có thể có nhiều vai trò (Admin NexusZone đặt trong phần mềm NexusZone Admin): **Quản lý đào tạo** (toàn quyền vận hành trung tâm — tuyển sinh, lớp, học viên, sổ thu chi, tỉ lệ chia, chốt tháng, cài đặt), **Cổ đông**, **Sale**, **Coach** (coach hợp tác), **Trợ giảng**. Từ 30/11 **không còn vai trò quản lý đào tạo**: gộp với Quản lý đào tạo cũ thành một; trong database vai trò này giữ mã `chu` (để quyền / RLS cũ chạy nguyên), mã `quan-ly` cũ được đổi sang `chu` (migration `20261209000000_nexuszone_staff.sql`). Quyền của từng vai trò khai báo ở `src/lib/permissions.ts`; menu, từng trang và từng server action kiểm tra bằng `requirePerm()`, còn database chặn bằng RLS (`has_any_role`, `works_in_session`…). Trợ giảng không đọc trực tiếp bảng học viên / lớp; danh sách học viên của buổi lấy qua hàm `session_roster()` (không có số điện thoại, học phí, ghi chú).

Tuyển sinh: chỉ chuyển sang **Đã chốt** qua nút Chốt / xác nhận tiền offer, bắt buộc chọn **người chốt** (database cũng chặn). Người chốt được lưu theo từng đăng ký học viên × lớp. Sau khi chốt, nhu cầu nằm ở Cần xử lý của quản lý đào tạo cho tới khi bấm "Xác nhận đã xếp lớp".

## Chia tiền theo buổi

Mỗi buổi học (không phải học thử, không bị huỷ) có học viên bị trừ buổi theo Quy định lớp học sinh **bút toán** cho từng học viên: khoản đem chia = phí buổi (trả theo buổi) hoặc giá gói ÷ số buổi (làm tròn xuống). Khoản này chia theo tỉ lệ do Admin NexusZone đặt trong phần mềm NexusZone Admin (*Cài đặt trung tâm › Tỉ lệ chia & cổ đông*; web không hiện) (mặc định sale 10%, coach đứng lớp 50%, quỹ dự phòng 5%, quỹ vận hành 10%, quỹ phát triển 5%, cổ đông 20%). Mỗi phần làm tròn xuống, phần lẻ vào quỹ vận hành. Sale = người chốt của đăng ký; coach = người dạy thực tế của buổi (kể cả dạy thay).

Database tự ghi lại bút toán (`regen_session_split`) khi đổi điểm danh, trạng thái / người dạy / giờ của buổi, học phí / số buổi / người chốt của đăng ký, hoặc tỉ lệ — trừ khi tháng đó đã chốt (`split_months`). Bút toán không ai ghi tay qua API; quản lý đào tạo thấy hết, người khác chỉ thấy phần của mình. Kiểm tra trên Postgres thử: `psql -v ON_ERROR_STOP=1 -f supabase/tests/split_engine_test.sql`.

### Học viên chưa đóng đủ

Bút toán chia theo buổi đã học, không đợi học viên đóng đủ tiền. Trang **Chia tiền tháng** (tháng chưa chốt) liệt kê học viên có buổi trong tháng mà tổng khoản đã đem chia tới hết tháng lớn hơn số đã đóng (thu − hoàn tiền trong sổ), kèm số thiếu; nút Chốt tháng cũng nhắc. Chỉ cảnh báo — chốt vẫn trả đủ theo buổi (`unpaidShares` trong `src/lib/split.ts`).

### Học bù và dời buổi do mưa

- **Học bù** (Học viên › hồ sơ › mục *Học bù*, quản lý đào tạo): học viên báo nghỉ (không mất buổi) được (a) **ghép vào buổi có sẵn của lớp khác** trong 45 ngày tới, hoặc (b) **tạo buổi bù riêng** (ngày, giờ, phút, coach, sân). Có thể chọn "bù cho buổi nghỉ" để theo dõi buổi nào đã bù.
- Giới hạn theo Cài đặt › Quy định lớp học: **số buổi bù tối đa / khoá** (0 = không cho bù) và **hạn học bù** (trong N ngày sau buổi cuối của lớp). Database chặn khi vượt.
- Buổi bù hiện trong danh sách điểm danh của buổi đó (nhãn *Học bù*), trong lịch của coach dạy và khu học viên. Điểm danh ở buổi bù **trừ vào gói gốc** (`attendance.enrollment_id`), chia tiền theo học phí gói gốc, **coach dạy buổi bù nhận phần dạy**, sale vẫn là người chốt gói gốc. Bỏ lượt bù được khi chưa điểm danh; buổi bù riêng không còn ai thì tự xoá.
- **Huỷ do mưa / sân đóng · dời buổi** (trang buổi học): huỷ buổi kèm lý do và thêm buổi thay cùng giờ tuần sau; lớp đã có buổi hôm đó thì thêm sau buổi cuối của lớp một tuần. Báo nghỉ của buổi huỷ được gỡ.
- Kiểm tra: `psql -v ON_ERROR_STOP=1 -f supabase/tests/makeup_test.sql`.

### Thanh toán, học thử, hoàn phí, chia nhu cầu

- **Ảnh chuyển khoản**: trang `/thanh-toan/<mã>` có ô đính kèm ảnh (bắt buộc khi Cài đặt › Thanh toán bật "phải gửi ảnh"). Ảnh vào kho riêng tư `chung-tu/<trung tâm>/offer/<mã>/`; người xác nhận bấm *Xem ảnh chuyển khoản* ở offer trong chi tiết nhu cầu.
- **Xác nhận tiền**: **Sale** (quyền `xac-nhan-tien`, xem được ảnh chuyển khoản của offer); Quản lý đào tạo vẫn làm được. Cần xử lý → *Học viên báo đã chuyển khoản* dẫn thẳng tới nhu cầu.
- **Offer hết hạn**: hiện nhãn *Hết hạn* kèm nút *Gia hạn* (thêm số ngày giữ ưu đãi) / *Huỷ*; Cần xử lý có nhóm *Offer đã hết hạn*.
- **Phí học thử** (khi Quy định lớp học = có phí): nút *Đã thu …* ở Tuyển sinh › Học thử (và trang buổi học thử) ghi một dòng thu *Phí học thử*. Bật "trừ phí học thử" thì offer tạo sau đó tự trừ phần đã thu (học viên thấy dòng "Trừ phí học thử đã đóng").
- **Báo nghỉ muộn**: học viên vẫn báo được tới giờ học; sau hạn thì ghi *báo muộn*, tính như vắng (trừ buổi theo quy định). Coach thấy "Báo muộn (đang tính vắng): lý do" và đổi sang *Báo nghỉ* nếu muốn không trừ.
- **Hoàn phí** (hồ sơ học viên, quản lý): theo Quy định lớp học — đã học ≤ N buổi thì hoàn P% học phí các buổi còn lại, không quá số đã đóng trừ phần đã học. Ghi chi *Hoàn tiền* và cho đăng ký nghỉ.
- **Chia nhu cầu xoay vòng** (Cài đặt › Phân quyền › Chia nhu cầu = xoay vòng): nhu cầu mới từ mọi nguồn tự giao cho sale được giao ít gần đây nhất.
- **Lớp đang chạy**: thêm học viên khi lớp còn ít buổi hơn gói mặc định thì trang lớp nhắc số buổi sẽ dư.
- Kiểm tra: `psql -v ON_ERROR_STOP=1 -f supabase/tests/logic_fixes_test.sql`.

### Email thông báo (Resend)

Database tự gửi email qua Resend (tiện ích **pg_net**), nhắc lịch theo giờ bằng **pg_cron** của Supabase — không có workflow GitHub Actions theo lịch. Web vẫn chỉ dùng khoá công khai; khoá Resend nằm trong **Supabase Vault**.

| Sự kiện (bật / tắt trong phần mềm NexusZone Admin › Cài đặt trung tâm › Email thông báo) | Gửi cho |
|---|---|
| Nhu cầu mới | Sale phụ trách; chưa có thì sale + quản lý; không có ai thì quản lý |
| Học viên báo đã chuyển khoản | Sale phụ trách nhu cầu (chưa giao ai thì mọi sale) + Quản lý đào tạo |
| Học viên báo nghỉ / báo muộn | Người dạy buổi đó |
| Nhắc lịch học ngày mai (19:00) | Học viên đã liên kết tài khoản NexusZone (email của tài khoản đó) |
| Đánh giá mới | Quản lý đào tạo |
| Nhu cầu quá 24 giờ chưa gọi (08:00, gom 1 email) | Sale phụ trách; chưa có thì sale + quản lý |
| Buổi đã qua chưa điểm danh (08:00) | Người dạy buổi đó |
| Gói còn ≤ 2 buổi / hết buổi (08:00, báo lại khi số buổi đổi) | Người chốt gói; chưa có thì quản lý |
| Sinh nhật học viên trong 3 ngày (08:00) | Coach chính của lớp + quản lý |

Mặc định chỉ bật email cho nhu cầu mới, báo chuyển khoản, báo nghỉ, nhắc lịch học và đánh giá mới; các cảnh báo 08:00 bật trong phần mềm NexusZone Admin.

Cài đặt một lần:
1. Resend: dùng tên miền đã xác minh (ví dụ `nexuszone.vn`), tạo API key.
2. Supabase › Database › Extensions: bật `pg_net` và `pg_cron` (migration cũng thử tự bật).
3. Supabase › SQL Editor (thay giá trị, **không** đưa khoá vào repo hay chat):
   ```sql
   select vault.create_secret('re_xxxxxxxx', 'resend_api_key');
   select vault.create_secret('NexusZone Academy <thongbao@nexuszone.vn>', 'resend_from');
   select vault.create_secret('https://coach.nexuszone.vn', 'academy_site_url');
   ```
4. Chạy migration `20261204000000_email_notify.sql` (nếu đã chạy trước khi bật pg_cron thì chạy lại để đặt lịch nhắc).

Mỗi email chỉ gửi một lần (bảng `notify_log`); phần mềm NexusZone Admin (*Cài đặt trung tâm › Email gần đây*, qua `nz_center_get`, migration `20261228000000_admin_email_log.sql`) hiện 20 email gần nhất và trạng thái (*Đã gửi*, *Chưa có khoá Resend*, *Lỗi*). Lỗi gửi không làm hỏng thao tác chính. Kiểm tra: `psql -v ON_ERROR_STOP=1 -f supabase/tests/email_notify_test.sql` và `email_alerts_test.sql`.

### Đối soát ngân hàng (SePay)

SePay (gói miễn phí) theo dõi tài khoản nhận học phí và gọi webhook `POST /api/sepay` mỗi khoản tiền vào. Web chuyển nguyên khoá trong header `Authorization: Apikey …` và nội dung sang hàm `sepay_receive`; database so khoá với Supabase Vault, lưu giao dịch (không trùng theo mã giao dịch SePay) và tìm offer đang mở có **mã chuyển khoản** trong nội dung (không phân biệt hoa thường, dấu cách, gạch). Đủ số cần chuyển → offer sang *đã báo chuyển* + ghi chú "Ngân hàng đã nhận … — bấm Xác nhận tiền" (email cho người xác nhận nếu bật); thiếu → ghi "mới nhận x / y đ". **Không tự tạo học viên**: quản lý vẫn bấm Xác nhận tiền.

Cài đặt một lần:
1. my.sepay.vn → liên kết tài khoản ngân hàng nhận học phí. Một số ngân hàng (ví dụ BIDV) dùng **tài khoản ảo (VA)** như `96247NZ…`: tiền phải chuyển vào VA, không chuyển vào số tài khoản chính — nên ở Cài đặt › Thanh toán điền **số VA** (có chữ cái) để mã VietQR trỏ đúng.
2. Tích hợp WebHooks → thêm webhook "Có tiền vào", URL `https://coach.nexuszone.vn/api/sepay`, chứng thực **API Key** (tự đặt chuỗi dài khó đoán).
3. Supabase › SQL Editor: `select vault.create_secret('<chuỗi API Key ở bước 2>', 'sepay_api_key');` (không đưa vào repo hay chat).
4. Chuyển thử 10.000 đ với nội dung là mã một offer đang mở; Cài đặt › Thanh toán hiện giao dịch và trạng thái khớp.

Kiểm tra: `psql -v ON_ERROR_STOP=1 -f supabase/tests/sepay_test.sql`.

### Đánh giá của học viên (03/12/2026)

- **Học viên đánh giá, trung tâm chỉ xem / tổng hợp.** Khu học viên › Khoá học › Khoá của tôi: mỗi khoá / gói đã học ít nhất một buổi có nút **Đánh giá khoá học** — chấm sao *Chất lượng sân*, *Coach*, *Khoá học*, viết nhận xét và **góp ý cho trung tâm**; gửi lại là sửa.
- Quản lý › Học viên › **Đánh giá** (không còn form tự thêm đánh giá): tab **Tổng hợp** (04/12/2026: bỏ ô điểm trung bình chung; bảng **theo coach** — kèm sao sau buổi và khoá đã dạy —, **theo khoá học** — kèm coach dạy —, **theo sân** — kèm số lớp —, và bảng **theo lớp**: lớp · khoá học · coach · sân · điểm sân / coach / khoá · lượt · góp ý) · **Đánh giá của học viên** (từng đánh giá, nút *Đăng lên trang công khai* / *Gỡ*: chép nhận xét thành đánh giá trên academy.nexuszone.vn, tên hiện là "Học viên <tên gọi>", sao = điểm khoá học) · **Góp ý** · **Trên trang công khai** (ghim / ẩn / xoá các đánh giá đang hiện).
- Trang khoá học › cuối trang: khoá đã dạy / điểm danh không xoá được thì có nút **Huỷ khoá học** — huỷ các buổi chưa diễn ra, học viên đang học / bảo lưu chuyển *Đã nghỉ*, thôi tuyển sinh; buổi đã dạy, điểm danh, thu chi giữ nguyên. *Mở lại khoá* chỉ đổi trạng thái (buổi, học viên mở lại / xếp lại tay). Khu học viên › Tổng quan › *Gói của tôi* không hiện gói đã nghỉ (vẫn xem ở Khoá học).
- Trang khoá học › popup sửa học viên có nút **Bảo lưu** / **Học tiếp** (đăng ký bảo lưu không vào danh sách điểm danh, số buổi còn lại giữ nguyên).

### Tiến độ kỹ năng và điểm danh QR

- **Tiến độ kỹ năng** (Học viên › Tiến độ kỹ năng; khu Coach chỉ thấy học viên lớp mình; 03/12/2026): tab theo **loại khoá học** (Cơ bản, Sửa lỗi, Nâng cao… — loại của khoá gắn với lớp, lớp chưa gắn khoá vào tab *Chưa gắn khoá*), lọc thêm theo **mã lớp** (mọi lớp đang có học viên học; chọn một lớp thì có nút *In / lưu PDF bảng lớp này* để gửi riêng cho học viên lớp đó — 04/12/2026) / coach. Bảng: Học viên · Lớp · Phát bóng · Giao bóng · Drive forehand · Drive backhand · Drop · Volley · Dink · Smash · Reset · Speed up · Footwork (điểm 1–5 gần nhất từ nhận xét sau buổi) · Điểm trung bình. Bỏ ô số liệu, DUPR, xu hướng. Bộ kỹ năng chung ở `SKILLS` (`src/lib/teaching.ts`) — dùng cho form nhận xét của coach và các nút chọn nhanh *Nội dung / kỹ thuật được học* ở Đào tạo › Khoá học (bấm để thêm / bỏ, thiếu thì gõ thêm). Phép tính ở `src/lib/skills.ts`.
- **Điểm danh bằng QR** (trang buổi học): bấm *Tạo mã QR điểm danh*, đưa học viên quét (hoặc gửi link). QR mở `/hoc-vien/diem-danh/<buổi>?ma=<mã>`; học viên đăng nhập bằng tài khoản NexusZone (nếu chưa thì đăng nhập xong quay lại đúng trang) và bấm **Tôi có mặt**. Nhận từ 30 phút trước giờ học tới 30 phút sau giờ kết thúc; ghi đè báo nghỉ / vắng; người tự điểm danh có nhãn *Quét QR hh:mm*. *Đổi mã* khi ảnh QR bị gửi ra ngoài. Học viên phải đang học lớp đó (hoặc được xếp học bù vào buổi đó).
- Kiểm tra: `psql -v ON_ERROR_STOP=1 -f supabase/tests/qr_checkin_test.sql`.

> **03/12/2026: bỏ DUPR khỏi toàn bộ giao diện web** (hồ sơ coach, học viên, nhu cầu, khu học viên, thống kê, trang Học viên › DUPR chuyển về Học viên). Dữ liệu và đồng bộ với NexusZone vẫn giữ trong database; phần dưới chỉ còn để tham khảo.

### DUPR ID và điểm DUPR tự cập nhật

- **DUPR ID** ở hồ sơ học viên (Sửa thông tin), khi thêm học viên (cả ở trang lớp) và ở form đăng ký học thử; học viên tạo từ nhu cầu nhận DUPR ID của nhu cầu. Một ID chỉ gắn một học viên trong trung tâm. DUPR ID lấy trong app DUPR → nút chia sẻ → *Copy DUPR ID*.
- Có ID thì không cần gõ điểm: **điểm đôi** thành *DUPR hiện tại* (*DUPR đầu vào* chỉ điền khi còn trống), kèm ngày của điểm. Điểm cũ hơn không đè điểm mới hơn.
- Điểm đến từ ba nguồn: (1) **file thành viên club DUPR của trung tâm** — Học viên › DUPR → *Nhập file* (dupr.com → club → Members → Export CSV; nên nhập mỗi tuần hoặc sau mỗi giải); nhập ID mới cho học viên mà file đã có ID đó thì lấy điểm ngay; (2) **NexusZone** — mỗi lần một CLB trên Play nhập file DUPR, điểm theo ID tự sang đây; nút *Lấy điểm mới nhất* ở Học viên › DUPR (và tự chạy khi lưu DUPR ID mới) hỏi máy chủ NexusZone điểm của mọi ID trong trung tâm; (3) **học viên đã liên kết** — DUPR ID trong hồ sơ Play tự sang (lúc gắn mã và mỗi lần học viên lưu hồ sơ Play).
- Trang **Học viên › DUPR** (chỉ Quản lý đào tạo): hai tab *Có DUPR ID* / *Chưa có ID*, mỗi học viên một dòng: ID, DUPR hiện tại, ngày cập nhật, có trong file DUPR của trung tâm không. Bấm tên để điền / sửa ID.
- Web hỏi điểm qua `POST {NEXUSZONE_API_URL}/api/public/auth/academy-dupr` kèm phiên đăng nhập của người đang dùng (không cần khoá nào); NexusZone xác minh phiên rồi ghi qua các hàm `nz_dupr_*`.
- Kiểm tra: `psql -v ON_ERROR_STOP=1 -f supabase/tests/dupr_id_test.sql`.

### Chốt tháng, chi trả, quỹ, trợ giảng

- **Chốt tháng** (Tài chính › Chia tiền tháng, chỉ quản lý đào tạo): tính lại cả tháng, khoá số (`split_months`) và lập bảng phải trả (`split_payouts`) — mỗi người một dòng gộp phần dạy, chốt, cổ đông, trợ giảng, điều chỉnh tháng trước; mỗi quỹ một dòng.
- **Chi trả**: xem trạng thái đã trả — **Admin NexusZone chuyển tiền và đánh dấu đã trả** trong phần mềm NexusZone Admin (từ 04/12/2026, migration 47). Sau khi chốt chỉ quản lý đào tạo sửa số, bắt buộc lý do, ghi `split_audit` (ai, lúc nào, số cũ, số mới). Khoản đã trả mà sửa thì chênh lệch thành điều chỉnh tháng sau (`split_adjustments`).
- **Các quỹ**: số dư = phần vào từ bút toán chia − khoản chi (`fund_expenses`, có loại, ngày, ghi chú, ảnh chứng từ). Quảng cáo chi từ quỹ dự phòng; tiền sân / bóng lớp đặc thù chi từ quỹ vận hành (database chặn sai quỹ).
- **Trợ giảng** (ngoài 6 phần): mức trả trợ giảng theo lớp (tiền / buổi, tiền / tháng), học viên đã trả, đã chuyển cho trợ giảng + ảnh.
- Ảnh lưu ở kho riêng tư `chung-tu` của Supabase Storage, xem qua đường dẫn ký tạm 1 giờ.
- Kiểm tra: `psql -v ON_ERROR_STOP=1 -f supabase/tests/month_close_test.sql`.

### Báo cáo và thống kê

- **Báo cáo lãi / lỗ** (quản lý, cổ đông): theo buổi đã dạy — doanh thu đã dạy − coach − sale = phần trung tâm giữ; lãi / lỗ = cổ đông nhận + quỹ tăng thêm (vào − chi quỹ) + (học viên trả trợ giảng − phải trả trợ giảng). Số lấy qua hàm `split_summary` nên quản lý / cổ đông không thấy học phí từng học viên.
- **Thống kê** (quản lý đào tạo): Doanh thu (04/12/2026: theo tháng đã dạy / đã thu, đã thu so với đã dạy, theo khoá học, hình thức, coach đứng lớp, học viên mới / học tiếp — phần chia tiền và lãi / lỗ chỉ ở Tài chính › Báo cáo), Tuyển sinh (phễu, nguồn, theo người chốt), Học viên (mới, chuyên cần, học tiếp, DUPR), Hiệu suất coach (buổi, dạy thay, lượt học viên, doanh thu, phần coach).
- **Thu nhập của tôi** (coach, sale, trợ giảng): phần dạy, phần chốt, trợ giảng của tháng (tạm tính tới khi chốt) và lịch sử chi trả — chi tiết theo buổi dạng bảng (ngày, lớp · buổi N, số học viên, tiền), cột phải *Đã chốt & chi trả*. Khu Coach (04/12/2026): trang có dải tab thì không lặp tiêu đề trang; *Giáo án của tôi* chưa có giáo án thì hiện khối hướng dẫn giữa trang. **Phần của tôi** (cổ đông): phần cổ đông theo tháng; Admin NexusZone gắn tài khoản cho cổ đông trong phần mềm NexusZone Admin.
- Tab "Lương & hoa hồng" cũ trong Sổ thu chi đã bỏ: hoa hồng theo % offer được thay bằng 10% theo buổi cho người chốt.

## Kết nối NexusZone Play

Web này và NexusZone Play (repo `pickleball-manager`) dùng hai database riêng, nối với nhau qua API của NexusZone:

| Luồng | Cách chạy |
|---|---|
| **Gắn tài khoản học viên** | Trang học viên → thẻ *Tài khoản NexusZone* → **Tạo mã liên kết** (quản lý; mã `NZA-XXXX-XXXX`, dùng một lần, hết hạn 14 ngày). Học viên mở Play → Lớp học → NexusZone Academy → nhập mã. |
| **Lịch học sang Play** | Khi học viên mở mục NexusZone Academy trong Play, máy chủ NexusZone đọc buổi học 45 ngày tới (giờ, lớp, sân, coach, trạng thái) và số buổi còn lại của từng gói. Không có học phí, SĐT, ghi chú. Dời / huỷ buổi ở đây thì Play thấy ngay lần mở sau. |
| **DUPR về Academy** | Lúc liên kết và mỗi khi người chơi lưu hồ sơ trên Play: có DUPR ID thì ID đó + điểm DUPR mới nhất NexusZone biết sang hồ sơ học viên; chưa có ID thì trình độ tự khai (*DUPR hiện tại*; *DUPR đầu vào* nếu còn trống) — dùng cho thống kê DUPR tăng. CLB trên Play nhập file DUPR thì điểm theo ID cũng sang đây. |
| **Nhu cầu từ Play** | Người chơi bấm *Đăng ký học* trong Play (đồng ý chia sẻ tên, SĐT, DUPR) → nhu cầu vào Tuyển sinh với nguồn **NexusZone Play**. |

- Máy chủ NexusZone gọi các hàm `nz_centers`, `nz_redeem_link`, `nz_player_overview`, `nz_set_dupr`, `nz_set_dupr_id`, `nz_dupr_apply`, `nz_dupr_ids`, `nz_unlink`, `nz_submit_lead` bằng khoá máy chủ của project Supabase này, đặt ở Render (`COACH_WEB_SUPABASE_URL`, `COACH_WEB_SERVICE_KEY` — đã có từ trước cho NexusZone Admin). Người đăng nhập web này hay khách đều không gọi được các hàm đó.
- Huỷ liên kết: ở thẻ *Tài khoản NexusZone* (quản lý) hoặc học viên tự huỷ trong Play.
- Kiểm tra: `psql -v ON_ERROR_STOP=1 -f supabase/tests/nexuszone_link_test.sql` (Postgres thử cần role `service_role`).

## Tên miền và trang NexusZone Academy

- Web này chạy ở **`https://coach.nexuszone.vn`**. Cài: Vercel → project này → Settings → Domains → thêm `coach.nexuszone.vn`; Cloudflare DNS thêm CNAME `coach` trỏ tới giá trị Vercel hiện (DNS only); Supabase Auth đổi Site URL và Redirect URLs như mục *Cấu hình Supabase Auth*.
- **Chia vai (30/11): `academy.nexuszone.vn` là nơi duy nhất khách tìm hiểu học viện**; web này không còn trang giới thiệu riêng. `/`, `/khoa-hoc` (→ `/dao-tao`), `/doi-ngu` và `/danh-gia` (→ `/gioi-thieu`), `/bai-viet`, `/video` (→ `/bai-viet`), `/lich-san` (→ `/tuyen-sinh`) **chuyển tạm (307)** sang academy.nexuszone.vn (`next.config.ts`, biến `NEXT_PUBLIC_ACADEMY_URL`). Web này giữ: hồ sơ từng coach **`/doi-ngu/<mã>`** (thanh tab trên đầu dẫn sang các mục của Academy), `/dang-ky` học thử, `/thanh-toan/…`, **`/dang-nhap`** và khu học viên / Coach / Quản lý. academy.nexuszone.vn có nút **Đăng nhập** sang đây. Video bài giảng vẫn xem trong khu học viên; *Tuyển sinh → Form & trang công khai* liệt kê link Academy để gửi khách.
- Trang **`academy.nexuszone.vn`** (repo `pickleball-manager`) hiện khoá học, lớp đang tuyển (kèm số chỗ còn lại), bài viết, đánh giá và đội ngũ coach lấy từ phần **công khai** của database này; thẻ coach ở đó dẫn về `coach.nexuszone.vn/doi-ngu/<mã>`. Đăng ký học ở trang Academy vào thẳng **Tuyển sinh › Nhu cầu** (nguồn "NexusZone Academy").
- Muốn một khoá / lớp hiện bên Academy: bật công khai cho khoá, bật **Đang tuyển** cho lớp. Thay đổi hiện bên đó sau khoảng 1 phút.
