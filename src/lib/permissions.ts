// Vai trò và quyền trong khu quản lý.
// Một người có thể có nhiều vai trò; quyền là hợp các vai trò. Menu chỉ hiện mục được phép, và mọi
// trang / server action đều tự kiểm tra lại bằng requirePerm (src/lib/auth.ts). RLS trong database là lớp chặn cuối.

// Vai trò quản lý: MỘT vai trò "Quản lý đào tạo" toàn quyền vận hành trung tâm. Trong database vẫn mang mã "chu"
// (Team Leader cũ đã bỏ, gộp vào đây — migration 20261209000000_nexuszone_staff.sql đổi mã "quan-ly" cũ sang "chu").
// Mã "quan-ly" chỉ còn để đọc dữ liệu cũ, không cấp mới. Tài khoản và vai trò do Admin NexusZone đặt (phần mềm Admin).
export type Role = "chu" | "quan-ly" | "co-dong" | "coach" | "sale" | "tro-giang";

export const ROLES: { value: Role; label: string; hint: string }[] = [
  { value: "chu", label: "Quản lý đào tạo", hint: "Toàn quyền vận hành trung tâm: tuyển sinh, lớp, học viên, sổ thu chi, tỉ lệ chia, chốt tháng, cài đặt" },
  { value: "co-dong", label: "Cổ đông", hint: "Xem báo cáo lãi / lỗ, các quỹ, phần của mình" },
  { value: "coach", label: "Coach", hint: "Lịch của mình, học viên lớp mình, điểm danh, thu nhập" },
  { value: "sale", label: "Sale", hint: "Tuyển sinh, xác nhận tiền học viên đã chuyển, thu nhập của mình" },
  { value: "tro-giang", label: "Trợ giảng", hint: "Lịch được phân, điểm danh, tiền của mình; không thấy học phí, số điện thoại" },
];
export const roleLabel = (r: Role) => ROLES.find((x) => x.value === (r === "quan-ly" ? "chu" : r))?.label ?? r;

export type Perm =
  | "tong-quan"
  | "can-xu-ly"
  | "tin-nhan"
  | "lich-cua-toi"
  | "lich-trung-tam"
  | "diem-danh"
  | "hoc-vien"
  | "hoc-vien-sua"
  | "danh-gia"
  | "lop"
  | "lop-sua"
  | "goi-buoi"
  | "giao-an"
  | "giao-an-rieng"
  | "tuyen-sinh"
  | "xac-nhan-xep-lop"
  | "xac-nhan-tien"
  | "tai-chinh"
  | "tro-giang-bang"
  | "quy-xem"
  | "bao-cao"
  | "thu-nhap"
  | "phan-cua-toi"
  | "thong-ke"
  | "doi-ngu"
  | "phan-cong"
  | "bang-cong"
  | "cai-dat"
  | "ti-le";

export const ALL_PERMS: Perm[] = [
  "tong-quan", "can-xu-ly", "tin-nhan", "lich-cua-toi", "lich-trung-tam", "diem-danh", "hoc-vien", "hoc-vien-sua", "danh-gia",
  "lop", "lop-sua", "goi-buoi", "giao-an", "giao-an-rieng", "tuyen-sinh", "xac-nhan-xep-lop", "xac-nhan-tien", "tai-chinh", "tro-giang-bang", "quy-xem",
  "bao-cao", "thu-nhap", "phan-cua-toi", "thong-ke", "doi-ngu", "phan-cong", "bang-cong", "cai-dat", "ti-le",
];

const BY_ROLE: Record<Role, Perm[]> = {
  chu: ALL_PERMS,
  // Mã cũ (trước khi gộp): như vai trò quản lý toàn quyền.
  "quan-ly": ALL_PERMS,
  "co-dong": ["tong-quan", "bao-cao", "quy-xem", "phan-cua-toi"],
  coach: ["tong-quan", "tin-nhan", "lich-cua-toi", "diem-danh", "hoc-vien", "lop", "giao-an-rieng", "thu-nhap", "tro-giang-bang"],
  // Sale xác nhận đã nhận tiền (đối chiếu ảnh chuyển khoản / sao kê / SePay) rồi học viên được tạo tự động.
  sale: ["tong-quan", "tin-nhan", "tuyen-sinh", "xac-nhan-tien", "thu-nhap"],
  "tro-giang": ["tong-quan", "lich-cua-toi", "diem-danh", "thu-nhap"],
};

/** Danh sách quyền của một người (truyền được sang component phía trình duyệt). */
export function permsFor(roles: Role[]): Perm[] {
  const set = new Set<Perm>();
  for (const r of roles) for (const p of BY_ROLE[r] ?? []) set.add(p);
  return ALL_PERMS.filter((p) => set.has(p));
}

export const hasRole = (roles: Role[], ...wanted: Role[]) => wanted.some((r) => roles.includes(r));

/** Chỉ thấy phần việc của mình (không phải quản lý): lịch, học viên, lớp lọc theo người dạy. */
export const seesOnlyOwnTeaching = (roles: Role[]) => !hasRole(roles, "chu", "quan-ly");

// ── Khu làm việc ────────────────────────────────────────────────────────────────
// Một web, ba khu: trang học viên (công khai + khu học viên), khu Coach (/coach) và khu Quản lý (/quan-ly).
// Mỗi khu chỉ dùng các vai trò thuộc khu đó: quản lý kiêm coach vào /coach thì chỉ thấy phần mình dạy.

export type Zone = "quan-ly" | "coach";

export const ZONES: { value: Zone; label: string; href: string; roles: Role[] }[] = [
  { value: "quan-ly", label: "Quản lý", href: "/quan-ly", roles: ["chu", "quan-ly", "co-dong", "sale"] },
  { value: "coach", label: "Coach", href: "/coach", roles: ["coach", "tro-giang"] },
];

export const zoneOf = (z: Zone) => ZONES.find((x) => x.value === z)!;

/** Vai trò của người này dùng được trong một khu. */
export const rolesInZone = (roles: Role[], zone: Zone) => roles.filter((r) => zoneOf(zone).roles.includes(r));

/** Các khu người này vào được (theo thứ tự ưu tiên khi vừa đăng nhập). */
export const zonesFor = (roles: Role[]) => ZONES.filter((z) => rolesInZone(roles, z.value).length > 0);
