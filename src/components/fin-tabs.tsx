import Link from "next/link";
import type { Perm } from "@/lib/permissions";

/** Các trang Tài chính gom thành 3 mục (03/12/2026); mỗi mục chuyển trang bằng hàng tab này. */
const GROUPS: Record<"thu" | "chia" | "bao", { path: string; label: string; perm: Perm }[]> = {
  thu: [
    { path: "/thu-chi", label: "Sổ thu chi", perm: "tai-chinh" },
    { path: "/thu-chi?tab=cho", label: "Chờ xác nhận", perm: "tai-chinh" },
    { path: "/thu-chi/cong-no", label: "Công nợ học viên", perm: "tai-chinh" },
    // 05/12/2026: giao dịch ngân hàng chuyển từ Cài đặt › Thanh toán về Thu chi; RLS chỉ cho Quản lý đào tạo xem.
    { path: "/thu-chi?tab=ngan-hang", label: "Giao dịch ngân hàng", perm: "cai-dat" },
  ],
  chia: [
    { path: "/tai-chinh/chia-tien", label: "Chia tiền tháng", perm: "tai-chinh" },
    { path: "/tai-chinh/bang-cong", label: "Bảng công", perm: "bang-cong" },
    { path: "/tai-chinh/chi-tra", label: "Chi trả", perm: "tai-chinh" },
    { path: "/tai-chinh/tro-giang", label: "Trợ giảng", perm: "tro-giang-bang" },
  ],
  bao: [
    { path: "/tai-chinh/bao-cao", label: "Lãi / lỗ", perm: "bao-cao" },
    { path: "/tai-chinh/quy", label: "Các quỹ", perm: "quy-xem" },
  ],
};

/**
 * Hàng tab của một mục Tài chính. Chỉ hiện ở khu Quản lý (trang Trợ giảng cũng dùng ở khu Coach) và khi có từ 2 tab trở lên.
 * `badge`: số nhỏ cạnh tab (ví dụ số khoản chờ xác nhận).
 */
export function FinTabs({
  group,
  on,
  session,
  badge = {},
}: {
  group: keyof typeof GROUPS;
  on: string;
  session: { base: string; zone: string; perms: readonly string[] };
  badge?: Record<string, number>;
}) {
  if (session.zone !== "quan-ly") return null;
  const tabs = GROUPS[group].filter((t) => session.perms.includes(t.perm));
  if (tabs.length < 2) return null;
  return (
    <nav className="seg mb-4" aria-label="Mục tài chính">
      {tabs.map((t) => (
        <Link key={t.path} href={`${session.base}${t.path}`} className={t.path === on ? "on" : ""}>
          {t.label}
          {badge[t.path] ? ` ${badge[t.path]}` : ""}
        </Link>
      ))}
    </nav>
  );
}
