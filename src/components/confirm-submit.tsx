"use client";

import { useFormStatus } from "react-dom";

/** Nút gửi form có hộp xác nhận (dùng cho Xoá). */
export function ConfirmSubmit({ message, className = "btn sm danger", children }: { message: string; className?: string; children: React.ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      disabled={pending}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {pending ? "Đang xoá…" : children}
    </button>
  );
}
