"use client";

import { Icon } from "@/components/icon";

/** Nút in / lưu PDF (trình duyệt mở hộp thoại in; chọn "Lưu dưới dạng PDF" để tải về). */
export function PrintButton({ label = "In / lưu PDF" }: { label?: string }) {
  return (
    <button type="button" className="btn primary" onClick={() => window.print()}>
      <Icon name="file" size={16} /> {label}
    </button>
  );
}
