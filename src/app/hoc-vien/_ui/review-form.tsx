"use client";

import { useState } from "react";
import { ActionForm, Submit } from "@/components/action-form";
import type { MyReview } from "@/lib/portal";
import { submitReview } from "../actions";


const ROWS = [
  ["venue", "Chất lượng sân"],
  ["coach", "Coach"],
  ["course", "Khoá học"],
] as const;

function StarRow({ name, label, value }: { name: string; label: string; value: number | null }) {
  const [v, setV] = useState(value ?? 0);
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-[14px] font-medium">{label}</span>
      <input type="hidden" name={name} value={v || ""} />
      <span className="stars" role="radiogroup" aria-label={`Chấm sao: ${label}`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={v === n} aria-label={`${n} sao`} className={n <= v ? "on" : ""} onClick={() => setV(v === n ? 0 : n)}>
            ★
          </button>
        ))}
      </span>
    </div>
  );
}

/**
 * Học viên đánh giá một khoá / gói đã học (03/12/2026): chất lượng sân, coach, khoá học (1–5 sao), nhận xét và góp ý
 * cho trung tâm. Gửi lại thì sửa đánh giá cũ. Trung tâm chỉ xem / tổng hợp ở khu Quản lý.
 */
export function ReviewForm({ enrollmentId, review }: { enrollmentId: string; review?: MyReview }) {
  const k = enrollmentId.slice(0, 8);
  return (
    <ActionForm action={submitReview} className="grid gap-3">
      <input type="hidden" name="enrollment_id" value={enrollmentId} />
      <div className="grid gap-1.5">
        {ROWS.map(([key, label]) => (
          <StarRow key={key} name={`${key}_stars`} label={label} value={review?.[`${key}_stars`] ?? null} />
        ))}
      </div>
      <div className="field">
        <label htmlFor={`rv_${k}_c`}>Nhận xét về khoá học</label>
        <textarea id={`rv_${k}_c`} name="comment" className="input" rows={3} maxLength={1000} defaultValue={review?.comment ?? ""} placeholder="Điều bạn thích, bạn tiến bộ ra sao…" />
      </div>
      <div className="field">
        <label htmlFor={`rv_${k}_f`}>Góp ý cho trung tâm</label>
        <textarea id={`rv_${k}_f`} name="feedback" className="input" rows={2} maxLength={1000} defaultValue={review?.feedback ?? ""} placeholder="Sân, giờ học, cách dạy… trung tâm cần cải thiện gì?" />
      </div>
      <div className="flex justify-end">
        <Submit pendingText="Đang gửi…">{review ? "Cập nhật đánh giá" : "Gửi đánh giá"}</Submit>
      </div>
    </ActionForm>
  );
}
