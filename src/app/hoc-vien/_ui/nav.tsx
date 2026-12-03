"use client";

import { BackButton } from "@/components/back-button";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Icon, type IconName } from "@/components/icon";

/** Các trang của khu học viên (mẫu Tutelo): thanh biểu tượng, nút menu, thanh đáy điện thoại dùng chung danh sách này. */
export const PAGES: { href: string; label: string; icon: IconName; bottom?: boolean }[] = [
  { href: "/hoc-vien", label: "Tổng quan", icon: "home", bottom: true },
  { href: "/hoc-vien/khoa-hoc", label: "Khoá học", icon: "book", bottom: true },
  { href: "/hoc-vien/giang-vien", label: "Giảng viên", icon: "users" },
  { href: "/hoc-vien/tin-nhan", label: "Tin nhắn", icon: "chat", bottom: true },
  { href: "/hoc-vien/lich", label: "Lịch học", icon: "cal", bottom: true },
  { href: "/hoc-vien/tien-trinh", label: "Tiến trình", icon: "chart" },
  { href: "/hoc-vien/cai-dat", label: "Cài đặt", icon: "gear" },
  { href: "/hoc-vien/tro-giup", label: "Trợ giúp", icon: "info" },
];

const activeOf = (path: string) =>
  [...PAGES].sort((a, b) => b.href.length - a.href.length).find((p) => path === p.href || path.startsWith(p.href + "/")) ?? PAGES[0];

/** Thanh biểu tượng hẹp bên trái: mỗi trang một nút tròn, trang đang mở nền navy; Trợ giúp ở dưới cùng. */
export function RailLinks({ unread }: { unread: number }) {
  const active = activeOf(usePathname());
  return (
    <>
      {PAGES.map((p) => (
        <Link
          key={p.href}
          href={p.href}
          className={`${p.href === active.href ? "on" : ""} ${p.href === "/hoc-vien/tro-giup" ? "mt-auto" : ""}`}
          title={p.label}
          aria-label={p.label}
          aria-current={p.href === active.href ? "page" : undefined}
        >
          <Icon name={p.icon} size={20} />
          <span className="rl">{p.label}</span>
          {p.href === "/hoc-vien/tin-nhan" && unread > 0 && <span className="bellcount" aria-label={`${unread} tin nhắn chưa đọc`}>{unread}</span>}
        </Link>
      ))}
    </>
  );
}

/** Nút menu (☰) mở danh sách mọi trang theo tên; đóng khi đổi trang. */
export function PageMenu({ align = "left" }: { align?: "left" | "right" }) {
  const path = usePathname();
  const active = activeOf(path);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.open = false;
  }, [path]);
  return (
    <details ref={ref} className={`pmenu ${align === "right" ? "right" : ""}`}>
      <summary aria-label="Tất cả trang" title="Tất cả trang">
        <Icon name="menu" size={20} />
      </summary>
      <nav aria-label="Các trang khu học viên">
        {PAGES.map((p) => (
          <Link key={p.href} href={p.href} className={p.href === active.href ? "on" : ""}>
            <Icon name={p.icon} size={17} /> {p.label}
          </Link>
        ))}
      </nav>
    </details>
  );
}

/** Tiêu đề lớn trên thanh trên: tên trang đang mở. */
export function PageTitle() {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <BackButton />
      <div className="ptitle truncate">{activeOf(usePathname()).label}</div>
    </div>
  );
}

/** Thanh đáy điện thoại: 4 trang hay dùng + "Thêm" (mọi trang). */
export function BottomTabs({ unread }: { unread: number }) {
  const path = usePathname();
  const active = activeOf(path);
  const more = !PAGES.some((p) => p.bottom && p.href === active.href);
  return (
    <nav className="mtabs" aria-label="Khu học viên">
      {PAGES.filter((p) => p.bottom).map((p) => (
        <Link key={p.href} href={p.href} className={p.href === active.href ? "on" : ""} aria-current={p.href === active.href ? "page" : undefined}>
          <span className="tile relative">
            <Icon name={p.icon} size={20} />
            {p.href === "/hoc-vien/tin-nhan" && unread > 0 && <span className="absolute -top-1 -right-1 size-2 rounded-full bg-[#e2483d]" aria-hidden />}
          </span>
          {p.label}
        </Link>
      ))}
      <Link href="/hoc-vien/cai-dat" className={more ? "on" : ""}>
        <span className="tile">
          <Icon name="more" size={20} />
        </span>
        Thêm
      </Link>
    </nav>
  );
}
