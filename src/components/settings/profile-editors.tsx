"use client";

import { moveItem, RowTools } from "@/components/ui-kit";

export type Strength = { title: string; text: string };
export type Milestone = { year: string; title: string; detail: string };

/** Danh sách "Điểm mạnh": tên ngắn + mô tả. */
export function StrengthsEditor({ items, onChange, error }: { items: Strength[]; onChange: (v: Strength[]) => void; error?: string }) {
  return (
    <>
      {items.map((s, i) => (
        <div key={i} className="flex items-start gap-1">
          <div className="grid min-w-0 flex-1 gap-2 md:grid-cols-[150px_minmax(0,1fr)]">
            <input className="input" style={{ height: 40 }} value={s.title} maxLength={40} placeholder="Footwork" aria-label={`Điểm mạnh ${i + 1}`} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} />
            <input className="input" style={{ height: 40 }} value={s.text} maxLength={200} placeholder="Mô tả ngắn" aria-label={`Mô tả điểm mạnh ${i + 1}`} onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} />
          </div>
          <RowTools index={i} count={items.length} onMove={(a, d) => onChange(moveItem(items, a, d))} onRemove={() => onChange(items.filter((_, j) => j !== i))} />
        </div>
      ))}
      {items.length < 12 && (
        <button type="button" className="justify-self-start text-left text-[13px] font-semibold text-faint hover:text-ink" onClick={() => onChange([...items, { title: "", text: "" }])}>
          + Thêm điểm mạnh
        </button>
      )}
      {error && <span className="err">{error}</span>}
    </>
  );
}

/** Danh sách mốc thời gian: năm + tiêu đề + ghi thêm. */
export function MilestonesEditor({ items, onChange, error, placeholder }: { items: Milestone[]; onChange: (v: Milestone[]) => void; error?: string; placeholder?: string }) {
  return (
    <>
      {items.length === 0 && <div className="text-[13px] text-faint">Chưa có mốc nào.</div>}
      {items.map((x, i) => (
        <div key={i} className="divide-row flex items-start gap-1 py-2.5">
          <div className="grid min-w-0 flex-1 gap-2 md:grid-cols-[96px_minmax(0,1fr)]">
            <input className="input num" style={{ height: 40 }} value={x.year} maxLength={20} placeholder="2024" aria-label={`Năm của mốc ${i + 1}`} onChange={(e) => onChange(items.map((y, j) => (j === i ? { ...y, year: e.target.value } : y)))} />
            <div className="grid gap-2">
              <input className="input" style={{ height: 40 }} value={x.title} maxLength={160} placeholder={placeholder ?? "Ví dụ: Chứng chỉ huấn luyện viên pickleball"} aria-label={`Mốc ${i + 1}`} onChange={(e) => onChange(items.map((y, j) => (j === i ? { ...y, title: e.target.value } : y)))} />
              <input className="input" style={{ height: 40 }} value={x.detail} maxLength={300} placeholder="Ghi thêm (không bắt buộc)" aria-label={`Ghi thêm của mốc ${i + 1}`} onChange={(e) => onChange(items.map((y, j) => (j === i ? { ...y, detail: e.target.value } : y)))} />
            </div>
          </div>
          <RowTools index={i} count={items.length} onMove={(a, d) => onChange(moveItem(items, a, d))} onRemove={() => onChange(items.filter((_, j) => j !== i))} />
        </div>
      ))}
      {error && <div className="err">{error}</div>}
    </>
  );
}
