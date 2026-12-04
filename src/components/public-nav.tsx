"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/icon";

// Trang giới thiệu nằm ở academy.nexuszone.vn; web này chỉ giữ hồ sơ từng coach, đăng ký, thanh toán, đăng nhập.
const TABS = [
  { href: "", label: "Trang chủ" },
  { href: "/gioi-thieu", label: "Đội ngũ" },
  { href: "/tuyen-sinh", label: "Tuyển sinh" },
  { href: "/dao-tao", label: "Đào tạo" },
  { href: "/bai-viet", label: "Bài viết" },
];

export function PublicTabs({ academy }: { academy: string }) {
  return (
    <nav className="ptabs" aria-label="NexusZone Academy">
      {TABS.map((t) => (
        <a key={t.href} href={`${academy}${t.href}`} className={t.href === "/gioi-thieu" ? "on" : ""}>
          {t.label}
        </a>
      ))}
    </nav>
  );
}

/** Nút dính đáy trên điện thoại. Ở trang chi tiết khoá thì thành "Đăng ký khoá này". */
function Cta({ zalo }: { zalo: string | null }) {
  const pathname = usePathname();
  useSearchParams();
  const m = pathname.match(/^\/khoa-hoc\/([a-z0-9-]+)$/);
  const coach = pathname.match(/^\/doi-ngu\/([a-z0-9-]+)$/);
  return (
    <div className="sticky-cta">
      {zalo && (
        <a href={zalo} target="_blank" rel="noopener noreferrer" aria-label="Nhắn Zalo" className="btn ghost">
          <Icon name="chat" />
        </a>
      )}
      <Link href={m ? `/dang-ky?khoa=${m[1]}` : coach ? `/dang-ky?coach=${coach[1]}` : "/dang-ky"} className="btn primary">
        {m ? "Đăng ký khoá này" : "Đăng ký học thử"}
      </Link>
    </div>
  );
}

export function StickyCta({ zalo }: { zalo: string | null }) {
  return (
    <Suspense>
      <Cta zalo={zalo} />
    </Suspense>
  );
}
