"use client";

import { useRef } from "react";
import { useFormStatus } from "react-dom";
import { updateSession } from "@/app/quan-ly/_actions/teaching";

function Spin() {
  const { pending } = useFormStatus();
  return pending ? <span className="text-[12px] text-faint">Đang lưu…</span> : null;
}

/**
 * Coach phụ trách một buổi (04/12/2026, chủ sản phẩm): đổi ngay ở dòng buổi của trang khoá học, chọn xong tự lưu.
 * Người khác coach chính của khoá = dạy thay (trang hiện nhãn "Dạy thay").
 */
export function TeacherPick({
  sessionId,
  value,
  mainId,
  people,
  back,
  label,
  disabled,
}: {
  sessionId: string;
  value: string;
  mainId: string | null;
  people: { id: string; name: string }[];
  back: string;
  label: string;
  disabled?: boolean;
}) {
  const form = useRef<HTMLFormElement>(null);
  const list = value && !people.some((p) => p.id === value) ? [{ id: value, name: "Người đã rời đội ngũ" }, ...people] : people;
  return (
    <form ref={form} action={updateSession} className="flex min-w-0 flex-1 items-center gap-1.5">
      <input type="hidden" name="id" value={sessionId} />
      <input type="hidden" name="back" value={back} />
      <select
        name="teacher_id"
        aria-label={label}
        className="input !h-9 min-w-0 flex-1 !py-1 text-[13.5px]"
        defaultValue={value}
        disabled={disabled}
        onChange={() => form.current?.requestSubmit()}
      >
        <option value="">Chưa phân coach</option>
        {list.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
            {p.id === mainId ? " (chính)" : ""}
          </option>
        ))}
      </select>
      <Spin />
    </form>
  );
}
