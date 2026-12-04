"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { fold } from "@/lib/fold";

export const SearchIcon = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="flex-none text-faint" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </svg>
);

export type PlanOption = {
  value: string;
  label: string;
  sub?: string;
  /** Chỉ hiện khi ô khác trong cùng form đang có giá trị này (vd. { main_coach_id: "<coach>" }). */
  when?: Record<string, string>;
  /** Điều kiện của giáo án (khoá học, thời lượng, số buổi): chỉ hiện khi khớp `need` của PlanPicker. null = không ràng buộc. */
  fit?: { course?: string | null; minutes?: number | null; sessions?: number | null };
  /** Luôn hiện (giáo án khoá đang dùng). */
  always?: boolean;
};
/** Điều kiện của khoá đang tạo / sửa. */
export type PlanNeed = { course?: string | null; minutes?: number | null; sessions?: number | null };
export type PlanGroup = { label: string; /** Nhóm có thể đổi tên theo ô khác: {coach} = tên đang chọn ở ô `nameFrom`. */ options: PlanOption[] };

/**
 * Ô chọn giáo án có tìm theo tên (04/12/2026, chủ sản phẩm: coach có nhiều giáo án thì gõ tên để tìm).
 * Dùng trong form (Thông tin khoá học, Tạo khoá học): gửi giá trị qua ô ẩn `name`. Lựa chọn có `when` chỉ hiện khi các ô
 * khác của form khớp — giáo án riêng chỉ hiện của coach chính đang chọn; đổi coach chính thì quay về lựa chọn đầu tiên.
 */
export function PlanPicker({
  id,
  name,
  groups,
  defaultValue,
  hint,
  need,
  needLabel,
  createHref,
}: {
  id: string;
  name: string;
  groups: PlanGroup[];
  defaultValue: string;
  hint?: string;
  /** Lọc giáo án theo điều kiện của khoá (04/12/2026); `needLabel` mô tả điều kiện trong thông báo "không có giáo án phù hợp". */
  need?: PlanNeed;
  needLabel?: string;
  createHref?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [value, setValue] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});
  const keyStr = [...new Set(groups.flatMap((g) => g.options.flatMap((o) => Object.keys(o.when ?? {}))))].sort().join(",");
  const keys = useMemo(() => (keyStr ? keyStr.split(",") : []), [keyStr]);

  // Theo dõi các ô khác của form (coach chính, khoá học…) để lọc lựa chọn.
  useEffect(() => {
    const form = box.current?.closest("form");
    if (!form || !keys.length) return;
    const read = () => {
      const next: Record<string, string> = {};
      for (const k of keys) {
        const el = form.elements.namedItem(k) as HTMLInputElement | HTMLSelectElement | null;
        next[k] = el && "value" in el ? el.value : "";
      }
      setFields((prev) => (keys.every((k) => prev[k] === next[k]) && Object.keys(prev).length === keys.length ? prev : next));
    };
    read();
    form.addEventListener("change", read);
    return () => form.removeEventListener("change", read);
  }, [keys]);

  const matches = (o: PlanOption) =>
    o.always ||
    !o.fit ||
    !need ||
    (["course", "minutes", "sessions"] as const).every((k) => need[k] == null || o.fit![k] == null || o.fit![k] === need[k]);
  const fits = (o: PlanOption) => (!o.when || Object.entries(o.when).every(([k, v]) => fields[k] === v)) && matches(o);
  const visible = groups.map((g) => ({ ...g, options: g.options.filter(fits) })).filter((g) => g.options.length);
  const all = visible.flatMap((g) => g.options);
  // Lựa chọn đang chọn bị ẩn (đổi coach chính / khoá học / số buổi): dùng giáo án phù hợp đầu tiên, không có thì cá nhân hoá.
  const loaded = !keys.length || Object.keys(fields).length > 0;
  const real = all.filter((o) => o.fit || o.when || o.always);
  const free = all.find((o) => !o.fit && !o.when && !o.always);
  const current = all.find((o) => o.value === value) ?? (loaded ? (real[0] ?? free) : undefined);
  const noMatch = loaded && real.length === 0;
  const chosen = current?.value ?? "";

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const k = fold(q.trim());
  const shown = visible.map((g) => ({ ...g, options: g.options.filter((o) => !k || fold(`${o.label} ${o.sub ?? ""}`).includes(k)) })).filter((g) => g.options.length);
  const count = all.length;

  return (
    <div ref={box} className="relative">
      <input type="hidden" name={name} value={chosen} />
      <button
        id={id}
        type="button"
        className="input flex w-full items-center justify-between gap-2 text-left"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (setOpen(!open), setQ(""))}
      >
        <span className="min-w-0 truncate">{current?.label ?? "Chọn giáo án"}</span>
        <Icon name="chevron" size={16} className="flex-none rotate-90 text-faint" />
      </button>
      {noMatch ? (
        <p className="mt-1.5 rounded-[12px] bg-[var(--color-warnbg)] px-3 py-2 text-[12.5px] text-ink" role="status">
          <b className="font-semibold">Hiện không có giáo án phù hợp với khoá học này</b>
          {needLabel ? ` (${needLabel})` : ""}. Đề nghị tạo giáo án
          {createHref ? (
            <>
              {" "}
              ở{" "}
              <a href={createHref} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-2">
                Đào tạo › Giáo án
              </a>
            </>
          ) : null}
          , hoặc dùng Giáo án cá nhân hoá (coach chủ động nội dung).
        </p>
      ) : (
        hint && <p className="mt-1.5 text-[12.5px] text-faint">{hint}</p>
      )}
      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-20 rounded-[16px] border border-[var(--color-line)] bg-card p-2 shadow-[0_12px_32px_rgba(11,31,63,0.14)]">
          {count > 6 && (
            <label className="mb-1.5 flex h-10 items-center gap-2 rounded-full bg-[var(--color-soft)] px-3.5">
              <SearchIcon />
              <span className="sr-only">Tìm giáo án</span>
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm theo tên giáo án…" maxLength={60} className="h-full w-full min-w-0 bg-transparent text-[14px] outline-none" />
            </label>
          )}
          <div role="listbox" aria-labelledby={id} className="max-h-[300px] overflow-y-auto">
            {shown.length === 0 && <p className="px-3 py-4 text-center text-[13px] text-faint">Không có giáo án phù hợp.</p>}
            {noMatch && !k && <p className="px-3 pb-1 pt-2 text-[12.5px] text-faint">Chưa có giáo án đúng khoá học, thời lượng và số buổi này.</p>}
            {shown.map((g) => (
              <div key={g.label} className="pb-1">
                <p className="px-3 pb-1 pt-2 text-[12px] font-semibold text-faint">{g.label}</p>
                {g.options.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    role="option"
                    aria-selected={o.value === chosen}
                    className={`block w-full rounded-[12px] px-3 py-2 text-left ${o.value === chosen ? "bg-[var(--color-soft)]" : "hover:bg-[var(--color-hover)]"}`}
                    onClick={() => (setValue(o.value), setOpen(false))}
                  >
                    <span className="block truncate text-[14px] font-medium">{o.label}</span>
                    {o.sub && <span className="block truncate text-[12.5px] text-faint">{o.sub}</span>}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
