"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { Icon } from "@/components/icon";

const ROOTS = ["/quan-ly", "/coach", "/hoc-vien"];
const PREV = "nz-trang-truoc";
const CUR = "nz-trang-nay";

/** Trang cha theo đường dẫn: /quan-ly/lich-day/tao → /quan-ly/lich-day (không lên quá gốc của khu). */
export function parentPath(path: string): string {
  const parts = path.replace(/\/+$/, "").split("/").filter(Boolean);
  if (parts.length <= 1) return "/" + (parts[0] ?? "");
  return "/" + parts.slice(0, -1).join("/");
}

const read = (k: string) => {
  try {
    return sessionStorage.getItem(k);
  } catch {
    return null;
  }
};
const write = (k: string, v: string) => {
  try {
    sessionStorage.setItem(k, v);
  } catch {}
};

/**
 * Nút quay lại (03/12/2026): mọi trang trong khu Quản lý / Coach / Học viên trừ trang chủ của khu.
 * Đã đi từ trang khác trong web tới thì quay lại đúng trang trước (như nút Back trình duyệt);
 * mở thẳng bằng link thì lên trang cha theo đường dẫn.
 */
export function BackButton({ className = "iconbtn" }: { className?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    const cur = read(CUR);
    if (cur !== pathname) {
      if (cur) write(PREV, cur);
      write(CUR, pathname);
    }
  }, [pathname]);
  if (ROOTS.includes(pathname.replace(/\/+$/, ""))) return null;
  return (
    <button
      type="button"
      className={className}
      title="Quay lại"
      aria-label="Quay lại"
      onClick={() => {
        if (read(PREV) && window.history.length > 1) router.back();
        else router.push(parentPath(pathname));
      }}
    >
      <Icon name="left" size={18} />
    </button>
  );
}
