import type { Role } from "./permissions";
import type { PriceRule } from "./venue-price";
import type { Course, MemberRole } from "./types";

/** Kết quả của server action lưu form: thông báo + lỗi theo tên trường. */
export type FormState = { ok: boolean; message: string; errors?: Record<string, string> } | null;



export type MemberRow = {
  user_id: string;
  role: MemberRole;
  roles: Role[];
  display_name: string | null;
  email: string | null;
  /** Tài khoản NexusZone đăng nhập (null: thành viên cũ chưa đăng nhập bằng NexusZone). */
  nz_user_id: string | null;
  /** Tên đăng nhập NexusZone (bảng staff_accounts), nếu có. */
  username?: string | null;
  /** Tài khoản do trung tâm tạo: gỡ khỏi đội thì xoá / khoá luôn. */
  created_by_academy?: boolean;
  commission_pct: number;
  wage_per_session: number;
  created_at: string;
};

export type InviteRole = Exclude<MemberRole, "owner">;
export type InviteRow = {
  id: string;
  /** Lời mời cũ theo email; lời mời mới theo tài khoản NexusZone (nz_user_id), email trống. */
  email: string | null;
  nz_user_id: string | null;
  username?: string | null;
  created_by_academy?: boolean;
  role: InviteRole;
  roles: Role[];
  display_name: string | null;
  created_at: string;
};

export type VenueAdmin = {
  id: string;
  name: string;
  address: string | null;
  district: string | null;
  image_url: string | null;
  maps_url: string | null;
  is_public: boolean;
  sort: number;
  /** Bảng giá theo khung giờ, giá mỗi giờ mỗi sân. */
  price_rules: PriceRule[];
};

export type CourseAdmin = Course & { is_public: boolean; sort: number };

export const SETTINGS_MENU = [
  { slug: "san", label: "Sân dạy", icon: "map", color: "teal", desc: "Nơi dạy, địa chỉ và bảng giá thuê theo khung giờ" },
  { slug: "mau-khoa", label: "Chương trình học", icon: "book", color: "indigo", desc: "Chương trình mẫu (giới thiệu, số buổi, nội dung) để tạo khoá học; hiển thị trên trang chủ Academy" },
  { slug: "gia-day", label: "Chi phí đào tạo", icon: "wallet", color: "cyan", desc: "Học phí 1 giờ theo chương trình học và hình thức lớp, mục đã gồm, chi phí dịch vụ báo giá thêm — Tạo khoá học tự tính học phí theo đây" },
  { slug: "quy-dinh", label: "Quy định lớp học", icon: "file", color: "amber", desc: "Báo nghỉ, trừ buổi, học bù, hoàn phí và học thử — áp dụng cho mọi lớp" },
  { slug: "thanh-vien", label: "Phân quyền", icon: "team", color: "violet", desc: "Quyền của từng vai trò và cách chia nhu cầu cho sale" },
  { slug: "mau-tin", label: "Mẫu tin nhắn", icon: "chat", color: "cyan", desc: "Tin nhắn soạn sẵn để gửi học viên qua Zalo" },
] as const;
export type SettingsSlug = (typeof SETTINGS_MENU)[number]["slug"];
