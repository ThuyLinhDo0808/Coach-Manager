"use client";

import Link from "next/link";
import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { SearchIcon } from "@/components/plan-picker";
import { fold } from "@/lib/fold";

const PAGE = 30;

function SearchBox({ value, onChange, placeholder, grey }: { value: string; onChange: (v: string) => void; placeholder: string; grey?: boolean }) {
  return (
    <label className={`flex h-11 w-full min-w-0 items-center gap-2 rounded-full px-4 ${grey ? "bg-card" : "bg-[var(--color-soft)]"}`}>
      <SearchIcon />
      <span className="sr-only">{placeholder}</span>
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={60} className="h-full w-full min-w-0 bg-transparent text-[14px] outline-none" />
    </label>
  );
}

function More({ shown, total, unit, onMore }: { shown: number; total: number; unit: string; onMore: () => void }) {
  if (total <= shown) return null;
  return (
    <div className="mt-3 flex items-center justify-between gap-3">
      <span className="text-[13px] text-faint">
        Đang hiện {shown} / {total} {unit}
      </span>
      <button type="button" className="btn" onClick={onMore}>
        Xem thêm
      </button>
    </div>
  );
}

export type PlanItem = { id: string; title: string; course_id: string | null; course: string | null; sessions: number; minutes: number; used: number; updated: string };

/**
 * Danh sách giáo án riêng có tìm + lọc (04/12/2026, chủ sản phẩm: một coach có thể có vài chục giáo án):
 * tìm theo tên giáo án / khoá học (không dấu), lọc theo khoá học và Đang dùng / Chưa dùng; hiện 30 rồi "Xem thêm".
 * Dùng ở khu Coach (Giáo án của tôi) và khu Quản lý (giáo án của coach đang chọn).
 */
export function PlanSearchList({ items, selected, hrefOf, courses, empty, grey }: { items: PlanItem[]; selected?: string | null; hrefOf: string; courses: { id: string; title: string }[]; empty: string; /** Đặt trên nền xám (gpanel, khu Coach). */ grey?: boolean }) {
  const [q, setQ] = useState("");
  const [course, setCourse] = useState("");
  const [use, setUse] = useState<"all" | "used" | "free">("all");
  const [shown, setShown] = useState(PAGE);
  const reset = () => setShown(PAGE);
  const k = fold(q.trim());
  const base = items.filter((r) => !course || r.course_id === course).filter((r) => !k || fold(`${r.title} ${r.course ?? ""}`).includes(k));
  const hit = base.filter((r) => (use === "all" ? true : use === "used" ? r.used > 0 : r.used === 0));
  const usedCourses = courses.filter((c) => items.some((r) => r.course_id === c.id));
  const chip = (v: typeof use, label: string, n: number) => (
    <button key={v} type="button" className={`chip ${use === v ? "on" : ""}`} aria-pressed={use === v} onClick={() => (setUse(v), reset())}>
      {label} <span className="num opacity-70">{n}</span>
    </button>
  );

  if (!items.length) return <p className="py-8 text-center text-[13.5px] text-faint">{empty}</p>;
  return (
    <div className="min-w-0">
      <SearchBox grey={grey} value={q} onChange={(v) => (setQ(v), reset())} placeholder="Tìm tên giáo án, khoá học…" />
      <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Lọc giáo án">
        {chip("all", "Tất cả", base.length)}
        {chip("used", "Đang dùng", base.filter((r) => r.used > 0).length)}
        {chip("free", "Chưa dùng", base.filter((r) => r.used === 0).length)}
        {usedCourses.length > 1 && (
          <select className="input !h-9 !w-auto !rounded-full !py-0 text-[13px]" value={course} onChange={(e) => (setCourse(e.target.value), reset())} aria-label="Lọc theo khoá học">
            <option value="">Mọi khoá học</option>
            {usedCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        )}
      </div>
      <p className="mt-2 px-1 text-[12.5px] text-faint">{hit.length} giáo án</p>
      {hit.length === 0 && <p className="py-6 text-center text-[13px] text-faint">Không có giáo án phù hợp.</p>}
      <div className="mt-1 grid gap-1">
        {hit.slice(0, shown).map((r) => (
          <Link key={r.id} href={`${hrefOf}${r.id}`} scroll={false} className={`block rounded-[14px] px-3 py-2.5 ${r.id === selected ? (grey ? "bg-card shadow-[var(--ring)]" : "bg-[var(--color-soft)]") : "hover:bg-[var(--color-hover)]"}`}>
            <span className="flex min-w-0 items-center justify-between gap-2">
              <b className="min-w-0 truncate text-[14px]">{r.title}</b>
              {r.used > 0 ? <span className="pill lime flex-none">Đang dùng · {r.used}</span> : <span className="pill n flex-none">Chưa dùng</span>}
            </span>
            <span className="block truncate text-[12.5px] text-faint">
              {r.sessions} buổi · {r.minutes} phút{r.course ? ` · ${r.course}` : ""} · sửa {r.updated}
            </span>
          </Link>
        ))}
      </div>
      <More shown={shown} total={hit.length} unit="giáo án" onMore={() => setShown((n) => n + PAGE)} />
    </div>
  );
}

export type CoachItem = { id: string; name: string; email: string | null; username: string | null; plans: number; used: number };

/**
 * Danh sách coach cho Quản lý đào tạo (04/12/2026): chỉ coach, không xổ giáo án ra đây — tìm theo tên, email, tên đăng nhập;
 * lọc Có giáo án / Đang dùng; bấm coach để xem giáo án của người đó bên phải.
 */
export function CoachPicker({ items, selected, hrefOf }: { items: CoachItem[]; selected: string | null; hrefOf: string }) {
  const [q, setQ] = useState("");
  const [f, setF] = useState<"all" | "has" | "used">("has");
  const [shown, setShown] = useState(PAGE);
  const k = fold(q.trim());
  const base = items.filter((r) => !k || fold(`${r.name} ${r.email ?? ""} ${r.username ?? ""}`).includes(k));
  const hit = base.filter((r) => (f === "all" ? true : f === "has" ? r.plans > 0 : r.used > 0));
  const chip = (v: typeof f, label: string, n: number) => (
    <button key={v} type="button" className={`chip ${f === v ? "on" : ""}`} aria-pressed={f === v} onClick={() => (setF(v), setShown(PAGE))}>
      {label} <span className="num opacity-70">{n}</span>
    </button>
  );
  return (
    <div className="card min-w-0">
      <SearchBox value={q} onChange={(v) => (setQ(v), setShown(PAGE))} placeholder="Tìm tên, email, @tên đăng nhập…" />
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Lọc coach">
        {chip("has", "Có giáo án", base.filter((r) => r.plans > 0).length)}
        {chip("used", "Đang dùng", base.filter((r) => r.used > 0).length)}
        {chip("all", "Mọi coach", base.length)}
      </div>
      <p className="mt-2 px-1 text-[12.5px] text-faint">{hit.length} coach</p>
      {hit.length === 0 && <p className="py-6 text-center text-[13px] text-faint">Không có coach phù hợp.</p>}
      <div className="mt-1 grid gap-1">
        {hit.slice(0, shown).map((o) => (
          <Link key={o.id} href={`${hrefOf}${o.id}`} scroll={false} className={`flex min-w-0 items-center gap-2.5 rounded-[14px] px-2.5 py-2 ${o.id === selected ? "bg-[var(--color-soft)]" : "hover:bg-[var(--color-hover)]"}`}>
            <Avatar name={o.name} size={34} soft />
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[14px]">{o.name}</b>
              <span className="block truncate text-[12.5px] text-faint">{[o.username ? `@${o.username}` : null, o.email].filter(Boolean).join(" · ") || "—"}</span>
            </span>
            <span className="flex-none text-right text-[12.5px] text-faint">
              <b className="num block text-[14px] text-ink">{o.plans}</b>giáo án
            </span>
          </Link>
        ))}
      </div>
      <More shown={shown} total={hit.length} unit="coach" onMore={() => setShown((n) => n + PAGE)} />
    </div>
  );
}
