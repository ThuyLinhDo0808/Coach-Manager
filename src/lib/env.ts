// Chỉ đọc ở phía server. Nhận cả tên biến tự nhập (NEXT_PUBLIC_...) lẫn tên do
// tích hợp Vercel ↔ Supabase tự thêm (SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_ANON_KEY).
// Không bao giờ đọc SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SECRET_KEY.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
export const SUPABASE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  process.env.SUPABASE_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  "";
/**
 * Khu (schema) chứa bảng / hàm của Academy. Project Supabase riêng: "public" (mặc định). Sau khi gộp vào database
 * NexusZone Play (pickleball-manager/docs/academy-merge.md): "academy" — đặt NEXT_PUBLIC_SUPABASE_SCHEMA=academy.
 */
export const SUPABASE_SCHEMA = process.env.NEXT_PUBLIC_SUPABASE_SCHEMA || process.env.SUPABASE_SCHEMA || "public";
/** Bật khi chuyển dữ liệu: mọi trang trả về trang "đang nâng cấp", không ghi gì vào database. */
export const MAINTENANCE = /^(1|true|on)$/i.test(process.env.MAINTENANCE || "");
export const DEFAULT_COACH_SLUG = process.env.NEXT_PUBLIC_DEFAULT_COACH_SLUG || "trung-muoi";

/** Chưa cấu hình Supabase thì web chạy bằng nội dung mẫu (xem sample-data.ts). */
export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);

/** Web NexusZone (NexusZone Play): học viên đăng nhập khu học viên bằng tài khoản ở đó. */
export const NEXUSZONE_WEB_URL = (process.env.NEXUSZONE_WEB_URL || "https://play.nexuszone.vn").replace(/\/+$/, "");

/** API của NexusZone (máy chủ NexusZone Play): trang /dang-nhap và trang Thành viên gọi thẳng từ trình duyệt. */
export const NEXUSZONE_API_URL = (process.env.NEXUSZONE_API_URL || "https://api.nexuszone.vn").replace(/\/+$/, "");
/** Mã site Cloudflare Turnstile (chống bot) của NexusZone — cần khi máy chủ NexusZone bật kiểm tra robot. */
export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || process.env.TURNSTILE_SITE_KEY || "";

/**
 * Trang giới thiệu NexusZone Academy (repo pickleball-manager): nơi duy nhất khách tìm hiểu (khoá, lớp, đội ngũ, bài viết,
 * đánh giá). Web này chỉ giữ hồ sơ từng coach (/doi-ngu/<mã>), đăng ký học thử, thanh toán và phần đăng nhập; các trang
 * giới thiệu cũ chuyển sang đây (next.config.ts).
 */
export const ACADEMY_URL = (process.env.NEXT_PUBLIC_ACADEMY_URL || "https://academy.nexuszone.vn").replace(/\/+$/, "");
