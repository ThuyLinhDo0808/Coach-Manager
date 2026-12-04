import type { IconName } from "@/components/icon";
import type { Perm, Zone } from "@/lib/permissions";

// Khung menu khu quản lý: 3 nhóm nhãn, mỗi mục có mục con.
// Mục con không có `href` là chưa có trang: menu hiện "Sắp có", không có link.

export type MenuChild = {
  label: string;
  href?: string;
  perm: Perm;
  /** Đường dẫn khác cũng tính là đang ở mục con này (ví dụ trang chi tiết). */
  also?: RegExp;
  /** Ẩn mục con khi người dùng có quyền này (ví dụ đã có mục bao quát hơn). */
  hideIf?: Perm;
};

export type MenuGroup = {
  key: string;
  label: string;
  short?: string;
  icon: IconName;
  color: string;
  section: "hang-ngay" | "dao-tao" | "kinh-doanh" | "trung-tam";
  children: MenuChild[];
};

export const SECTIONS = [
  { key: "hang-ngay", label: "Hằng ngày" },
  // Đào tạo là nhóm lớn ngang Hằng ngày / Kinh doanh (chủ sản phẩm, 03/12/2026).
  { key: "dao-tao", label: "Đào tạo" },
  { key: "kinh-doanh", label: "Kinh doanh" },
  { key: "trung-tam", label: "Trung tâm" },
] as const;

const Q = "/quan-ly";
const UUID = "[0-9a-f-]{36}";

export const MENU: MenuGroup[] = [
  {
    key: "tong-quan", label: "Tổng quan", icon: "home", color: "blue", section: "hang-ngay",
    // 04/12/2026: gộp "Hôm nay" và "Cần xử lý" thành một trang Tổng quan.
    children: [{ label: "Tổng quan", href: Q, perm: "tong-quan" }],
  },
  {
    key: "lich", label: "Lịch", icon: "cal", color: "cyan", section: "hang-ngay",
    children: [
      // Lịch dạy gồm cả lịch rảnh 1-1, điểm danh, lịch của tôi và trang từng buổi (vẫn mở được từ đây).
      { label: "Lịch dạy", href: `${Q}/lich-day`, perm: "lich-trung-tam", also: new RegExp(`^${Q}/lich-day(/(cua-toi|gio-ranh|diem-danh|${UUID})|/?$)`) },
      { label: "Tạo khoá học", href: `${Q}/lich-day/tao`, perm: "lop-sua" },
      { label: "Danh sách khoá học", href: `${Q}/khoa-hoc`, perm: "lop", also: new RegExp(`^${Q}/khoa-hoc/${UUID}`) },
    ],
  },
  {
    key: "hoc-vien", label: "Học viên", icon: "users", color: "violet", section: "hang-ngay",
    children: [
      { label: "Danh sách", href: `${Q}/hoc-vien`, perm: "hoc-vien", also: new RegExp(`^${Q}/hoc-vien/${UUID}`) },
      { label: "Tiến độ kỹ năng", href: `${Q}/hoc-vien/ky-nang`, perm: "hoc-vien" },
      { label: "Đánh giá", href: `${Q}/hoc-vien/danh-gia`, perm: "danh-gia" },
    ],
  },
  {
    key: "lop", label: "Khoá học", icon: "book", color: "indigo", section: "dao-tao",
    children: [{ label: "Khoá học", href: `${Q}/cai-dat/mau-khoa`, perm: "goi-buoi" }],
  },
  {
    key: "chi-phi", label: "Chi phí đào tạo", icon: "wallet", color: "indigo", section: "dao-tao",
    children: [{ label: "Chi phí đào tạo", href: `${Q}/cai-dat/gia-day`, perm: "cai-dat" }],
  },
  {
    key: "giao-an", label: "Giáo án", icon: "file", color: "indigo", section: "dao-tao",
    children: [{ label: "Giáo án", href: `${Q}/giao-an`, perm: "giao-an" }],
  },
  {
    key: "thu-vien", label: "Thư viện giảng dạy", icon: "video", color: "indigo", section: "dao-tao",
    // Bài viết đăng lên academy.nexuszone.vn là mục con của Thư viện giảng dạy (04/12/2026, chủ sản phẩm — bỏ khỏi Kinh doanh).
    children: [
      { label: "Video", href: `${Q}/noi-dung`, perm: "giao-an" },
      { label: "Bài viết", href: `${Q}/bai-viet`, perm: "giao-an" },
    ],
  },
  {
    key: "tuyen-sinh", label: "Tuyển sinh", icon: "inbox", color: "pink", section: "kinh-doanh",
    children: [
      // Học thử, Danh sách chờ đã có trên bảng Nhu cầu (03/12/2026); trang riêng vẫn mở được bằng link cũ.
      { label: "Nhu cầu", href: `${Q}/nhu-cau`, perm: "tuyen-sinh", also: new RegExp(`^${Q}/nhu-cau/(hoc-thu|cho)`) },
      { label: "Lịch tuyển sinh", href: `${Q}/lich-tuyen-sinh`, perm: "giao-an" },
      { label: "Form đăng ký", href: `${Q}/nhu-cau/form`, perm: "tuyen-sinh" },
    ],
  },
  {
    key: "tai-chinh", label: "Tài chính", icon: "wallet", color: "emerald", section: "kinh-doanh",
    children: [
      // 03/12/2026: gom còn 3 mục, chuyển trang bằng tab (src/components/fin-tabs.tsx).
      { label: "Thu chi", href: `${Q}/thu-chi`, perm: "tai-chinh", also: new RegExp(`^${Q}/thu-chi`) },
      // Bảng lương (04/12/2026): chia tiền tháng + bảng công (chuyển từ Đội ngũ) + chi trả + trợ giảng, chuyển bằng tab.
      { label: "Bảng lương", href: `${Q}/tai-chinh/chia-tien`, perm: "tai-chinh", also: new RegExp(`^${Q}/tai-chinh/(chi-tra|tro-giang|bang-cong)`) },
      { label: "Báo cáo", href: `${Q}/tai-chinh/bao-cao`, perm: "bao-cao", also: new RegExp(`^${Q}/(tai-chinh/quy|phan-cua-toi)`) },
      // Sale không có quyền tài chính chung vẫn xem thu nhập của mình; Quản lý đào tạo xem ở khu Coach.
      { label: "Thu nhập của tôi", href: `${Q}/thu-nhap`, perm: "thu-nhap", hideIf: "tai-chinh" },
    ],
  },
  {
    key: "thong-ke", label: "Thống kê", icon: "chart", color: "amber", section: "kinh-doanh",
    children: [
      { label: "Doanh thu", href: `${Q}/thong-ke`, perm: "thong-ke" },
      { label: "Tuyển sinh", href: `${Q}/thong-ke/tuyen-sinh`, perm: "thong-ke" },
      { label: "Học viên", href: `${Q}/thong-ke/hoc-vien`, perm: "thong-ke" },
      { label: "Hiệu suất coach", href: `${Q}/thong-ke/hieu-suat-coach`, perm: "thong-ke" },
      { label: "Bảng xếp hạng", href: `${Q}/thong-ke/xep-hang`, perm: "thong-ke" },
    ],
  },
  {
    key: "tin-nhan", label: "Hỗ trợ", icon: "chat", color: "pink", section: "trung-tam",
    children: [{ label: "Hỗ trợ", href: `${Q}/tin-nhan`, perm: "tin-nhan" }],
  },
  {
    key: "doi-ngu", label: "Đội ngũ", icon: "team", color: "teal", section: "trung-tam",
    children: [
      { label: "Danh sách", href: `${Q}/doi-ngu`, perm: "doi-ngu" },
      // 04/12/2026: Phân công khoá bỏ (đổi coach từng buổi ở trang khoá học), Bảng công sang Tài chính › Bảng lương.
      { label: "Hồ sơ giảng viên", href: `${Q}/doi-ngu/ho-so`, perm: "cai-dat" },
    ],
  },
  {
    key: "cai-dat", label: "Cài đặt", icon: "gear", color: "slate", section: "trung-tam",
    children: [
      { label: "Liên hệ & tuyển sinh", href: `${Q}/cai-dat/ho-so`, perm: "cai-dat", also: new RegExp(`^${Q}/cai-dat/?$`) },
      { label: "Quy định lớp học", href: `${Q}/cai-dat/quy-dinh`, perm: "cai-dat" },
      { label: "Thanh toán", href: `${Q}/cai-dat/nhan-tien`, perm: "cai-dat" },
      { label: "Phân quyền", href: `${Q}/cai-dat/thanh-vien`, perm: "cai-dat" },
      { label: "Sân dạy", href: `${Q}/cai-dat/san`, perm: "cai-dat" },
      { label: "Mẫu tin nhắn", href: `${Q}/cai-dat/mau-tin`, perm: "cai-dat" },
    ],
  },
];

// ── Khu Coach (/coach): coach và trợ giảng — chỉ phần việc của mình. ───────────────────
const C = "/coach";

export const COACH_SECTIONS = [
  { key: "hang-ngay", label: "Dạy học" },
  { key: "kinh-doanh", label: "Tiền của tôi" },
] as const;

export const COACH_MENU: MenuGroup[] = [
  {
    key: "tong-quan", label: "Tổng quan", icon: "home", color: "blue", section: "hang-ngay",
    children: [{ label: "Hôm nay", href: C, perm: "tong-quan" }],
  },
  {
    key: "tin-nhan", label: "Hỗ trợ", icon: "chat", color: "pink", section: "hang-ngay",
    children: [{ label: "Hỗ trợ", href: `${C}/tin-nhan`, perm: "tin-nhan" }],
  },
  {
    key: "lich", label: "Lịch dạy", short: "Lịch", icon: "cal", color: "cyan", section: "hang-ngay",
    children: [
      { label: "Lịch của tôi", href: `${C}/lich-day/cua-toi`, perm: "lich-cua-toi" },
      { label: "Khung giờ dạy", href: `${C}/lich-day/khung-gio`, perm: "lich-cua-toi" },
      { label: "Điểm danh & nhận xét", href: `${C}/lich-day/diem-danh`, perm: "diem-danh", also: new RegExp(`^${C}/lich-day/${UUID}`) },
    ],
  },
  {
    key: "hoc-vien", label: "Học viên", icon: "users", color: "violet", section: "hang-ngay",
    children: [
      { label: "Học viên lớp tôi", href: `${C}/hoc-vien`, perm: "hoc-vien", also: new RegExp(`^${C}/hoc-vien/${UUID}`) },
      { label: "Tiến độ kỹ năng", href: `${C}/hoc-vien/ky-nang`, perm: "hoc-vien" },
    ],
  },
  {
    key: "lop", label: "Lớp của tôi", short: "Lớp", icon: "book", color: "indigo", section: "hang-ngay",
    children: [
      { label: "Lớp", href: `${C}/khoa-hoc`, perm: "lop", also: new RegExp(`^${C}/khoa-hoc/${UUID}`) },
      { label: "Giáo án của tôi", href: `${C}/giao-an`, perm: "giao-an-rieng" },
    ],
  },
  {
    key: "ho-so", label: "Hồ sơ của tôi", short: "Hồ sơ", icon: "team", color: "teal", section: "hang-ngay",
    children: [{ label: "Hồ sơ của tôi", href: `${C}/ho-so`, perm: "tong-quan" }],
  },
  {
    key: "tai-chinh", label: "Thu nhập", icon: "wallet", color: "emerald", section: "kinh-doanh",
    children: [
      { label: "Thu nhập của tôi", href: `${C}/thu-nhap`, perm: "thu-nhap" },
    ],
  },
];

export const menuOf = (zone: Zone) => (zone === "coach" ? COACH_MENU : MENU);
export const sectionsOf = (zone: Zone): readonly { key: string; label: string }[] => (zone === "coach" ? COACH_SECTIONS : SECTIONS);

/** Mục con đang mở: khớp `also`, nếu không thì tiền tố dài nhất. */
export function activeChild(pathname: string, menu: MenuGroup[] = MENU): { group: MenuGroup; child: MenuChild } | null {
  let best: { group: MenuGroup; child: MenuChild; score: number } | null = null;
  for (const group of menu) {
    for (const child of group.children) {
      if (!child.href) continue;
      let score = -1;
      if (child.also?.test(pathname)) score = 10_000;
      else if (pathname === child.href) score = 5_000 + child.href.length;
      else if (child.href.lastIndexOf("/") > 0 && pathname.startsWith(child.href + "/")) score = child.href.length;
      if (score > (best?.score ?? -1)) best = { group, child, score };
    }
  }
  return best && { group: best.group, child: best.child };
}

/** Lọc menu theo quyền: bỏ mục con không được phép, bỏ nhóm không còn mục con nào có trang. */
export function menuFor(can: (p: Perm) => boolean, menu: MenuGroup[] = MENU): MenuGroup[] {
  return menu
    .map((g) => ({ ...g, children: g.children.filter((c) => can(c.perm) && !(c.hideIf && can(c.hideIf))) }))
    .filter((g) => g.children.some((c) => c.href));
}

/** Trang mặc định của nhóm: mục con đầu tiên có trang. */
export const groupHref = (g: MenuGroup) => g.children.find((c) => c.href)?.href ?? Q;
