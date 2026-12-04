"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Icon } from "@/components/icon";

/** Nhãn "Tháng 12, 2026 ⌄" — bấm mở lịch chọn ngày để nhảy tới ngày bất kỳ (quá khứ / tương lai). */
export function DateJump({ label, value, hrefOf }: { label: string; value: string; hrefOf: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  return (
    <span className="relative inline-flex">
      <button
        type="button"
        className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[17px] font-semibold hover:bg-[var(--color-hover)]"
        onClick={() => {
          const el = input.current;
          if (!el) return;
          try {
            el.showPicker();
          } catch {
            el.focus();
          }
        }}
      >
        {label} <Icon name="chevron" size={14} className="rotate-90" />
      </button>
      <input
        ref={input}
        type="date"
        aria-label="Chọn ngày"
        className="pointer-events-none absolute bottom-0 left-0 h-0 w-0 opacity-0"
        defaultValue={value}
        onChange={(e) => e.target.value && router.push(hrefOf.replace("__D__", e.target.value))}
      />
    </span>
  );
}
