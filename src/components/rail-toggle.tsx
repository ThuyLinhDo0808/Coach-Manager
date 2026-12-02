"use client";

import { useEffect } from "react";
import { Icon } from "@/components/icon";
import { useLocal } from "@/lib/use-local";

export const RAIL_KEY = "nz-menu-rong";

/**
 * Nút ☰ đầu thanh biểu tượng (khu Học viên, khu Coach — mẫu Tutelo): mở rộng thanh thành menu có chữ, bấm lần nữa
 * thu lại. Nhớ trên trình duyệt; áp bằng data-rail="mo" trên <html> (đoạn script trong <head> áp trước khi vẽ).
 */
export function RailToggle() {
  const [open, setOpen] = useLocal(RAIL_KEY, false);
  useEffect(() => {
    if (open) document.documentElement.dataset.rail = "mo";
    else delete document.documentElement.dataset.rail;
  }, [open]);
  return (
    <button type="button" className="railbtn" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Thu gọn menu" : "Mở rộng menu"} title={open ? "Thu gọn menu" : "Mở rộng menu"}>
      <Icon name="menu" size={20} />
    </button>
  );
}
