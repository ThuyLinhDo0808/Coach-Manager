import type { Perm, Role } from "@/lib/permissions";

// Trang nào cần quyền gì — khớp với requirePerm / requireOwner ở đầu từng trang (src/app/quan-ly/**).
// Dùng để KHÔNG hiện link tới trang người dùng không vào được (chủ sản phẩm 05/12/2026: không đẩy sang trang báo lỗi).
// Đường dẫn tính sau phần gốc của khu (/quan-ly hoặc /coach). Quy tắc đầu tiên khớp được dùng; không khớp = mở được.
type Need = Perm[] | "owner";
const RULES: [RegExp, Need][] = [
  [/^\/hoc-vien\/danh-gia/, "owner"],
  [/^\/hoc-vien\/dupr/, ["hoc-vien-sua"]],
  [/^\/hoc-vien(\/|$|\?)/, ["hoc-vien"]],
  [/^\/khoa-hoc(\/|$|\?)/, ["lop"]],
  [/^\/lich-day\/cua-toi/, ["lich-cua-toi"]],
  [/^\/lich-day\/khung-gio/, ["lich-cua-toi"]],
  [/^\/lich-day\/diem-danh/, ["diem-danh"]],
  [/^\/lich-day\/tao/, ["lop-sua"]],
  [/^\/lich-day\/[^/?]+/, ["diem-danh", "lich-trung-tam"]],
  [/^\/lich-day(\/?$|\?)/, ["lich-trung-tam"]],
  [/^\/nhu-cau/, ["tuyen-sinh"]],
  [/^\/tin-nhan/, ["tin-nhan"]],
  [/^\/giao-an/, ["giao-an-rieng", "giao-an"]],
  [/^\/tai-chinh\/bang-cong/, ["bang-cong"]],
  [/^\/tai-chinh\/bao-cao/, ["bao-cao"]],
  [/^\/tai-chinh\/quy/, ["quy-xem"]],
  [/^\/tai-chinh\/tro-giang/, ["tro-giang-bang"]],
  [/^\/(tai-chinh|thu-chi)/, ["tai-chinh"]],
  [/^\/thong-ke/, ["thong-ke"]],
  [/^\/doi-ngu\/ho-so/, "owner"],
  [/^\/doi-ngu/, ["doi-ngu"]],
  [/^\/(cai-dat|bai-viet|noi-dung|lich-tuyen-sinh)/, "owner"],
];

type Who = { base: string; perms: Perm[]; roles: Role[] };

/** Người này mở được link `href` không (link ngoài khu của mình thì luôn được). */
export function canOpen(who: Who, href: string): boolean {
  if (!href.startsWith(who.base)) return true;
  const rest = href.slice(who.base.length) || "/";
  const rule = RULES.find(([re]) => re.test(rest));
  if (!rule) return true;
  const need = rule[1];
  if (need === "owner") return who.roles.some((r) => r === "chu" || r === "quan-ly");
  return need.some((p) => who.perms.includes(p));
}
