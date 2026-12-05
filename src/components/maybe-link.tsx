import Link from "next/link";
import type { ReactNode } from "react";

/** Link khi người xem mở được trang đích; không thì chỉ là khối chữ (không dẫn sang trang báo "không đủ quyền"). */
export function MaybeLink({ href, className, children, scroll }: { href: string | null | false; className?: string; children: ReactNode; scroll?: boolean }) {
  return href ? (
    <Link href={href} className={className} scroll={scroll}>
      {children}
    </Link>
  ) : (
    <div className={className}>{children}</div>
  );
}
