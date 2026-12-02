"use client";

import { useState } from "react";
import { saveClassFormats } from "@/app/quan-ly/cai-dat/actions";
import { SaveAct, SaveError, useSave } from "@/components/form-kit";
import type { ClassFormatInfo } from "@/lib/class-formats";

/** Lớp & khoá học › Lớp: thông tin từng hình thức lớp 1:1 … 1:4 (mô tả, dành cho ai, ghi chú). */
export function ClassFormatsForm({
  formats,
  stats,
  canEdit,
}: {
  formats: ClassFormatInfo[];
  /** Theo hình thức: số lớp đang mở, khoảng giá dạy / buổi. */
  stats: Record<string, { open: number; price: string | null }>;
  canEdit: boolean;
}) {
  const [list, setList] = useState(formats);
  const save = useSave(saveClassFormats, list);
  const patch = (i: number, p: Partial<ClassFormatInfo>) => setList(list.map((f, j) => (j === i ? { ...f, ...p } : f)));
  return (
    <form onSubmit={save.onSubmit} noValidate className="card mb-5">
      <h2 className="h2">
        <span>
          Hình thức lớp
          <span className="sub mt-0.5 block font-normal">Số học viên trên 1 coach. Học phí theo Cài đặt › Giá dạy.</span>
        </span>
        {canEdit && (
          <span className="flex flex-none items-center gap-2">
            <SaveAct save={save} />
          </span>
        )}
      </h2>
      <SaveError save={save} />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {list.map((f, i) => {
          const n = Number(f.value.slice(2));
          const st = stats[f.value];
          return (
            <section key={f.value} className="grid content-start gap-2.5 rounded-[18px] bg-[var(--color-soft)] p-4">
              <div className="flex items-center justify-between gap-2">
                <b className="text-[20px] font-semibold">Lớp {f.value}</b>
                <span className="pill n">{n} học viên</span>
              </div>
              <div className="text-[13px] text-faint">
                {st?.open ? `${st.open} lớp đang mở` : "Chưa có lớp đang mở"}
                {st?.price ? ` · ${st.price} / buổi / học viên` : ""}
              </div>
              <div className="field">
                <label htmlFor={`fm_s_${i}`}>Mô tả</label>
                <textarea id={`fm_s_${i}`} className="input" rows={3} maxLength={300} value={f.summary} readOnly={!canEdit} onChange={(e) => patch(i, { summary: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor={`fm_a_${i}`}>Dành cho ai</label>
                <input id={`fm_a_${i}`} className="input" maxLength={200} value={f.audience} readOnly={!canEdit} onChange={(e) => patch(i, { audience: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor={`fm_n_${i}`}>Ghi chú</label>
                <input id={`fm_n_${i}`} className="input" maxLength={300} value={f.note} readOnly={!canEdit} onChange={(e) => patch(i, { note: e.target.value })} />
              </div>
            </section>
          );
        })}
      </div>
    </form>
  );
}
