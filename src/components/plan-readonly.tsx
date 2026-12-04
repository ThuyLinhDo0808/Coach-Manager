import type { Lesson } from "@/lib/course-plans";

/** Giáo án chỉ xem: danh sách buổi đánh số (Quản lý đào tạo xem giáo án riêng của coach; người dạy thay xem buổi mình dạy). */
export function PlanLessons({ lessons, highlight, from = 1 }: { lessons: Lesson[]; highlight?: number; from?: number }) {
  return (
    <ol className="overflow-hidden rounded-[14px] border border-[var(--color-line)]">
      {lessons.map((l, k) => { const i = k + from - 1; return (
        <li key={i} className={`flex gap-3 px-4 py-3 ${k ? "border-t border-[var(--color-line)]" : ""} ${highlight === i + 1 ? "bg-[var(--color-goodbg)]" : ""}`}>
          <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-[var(--color-navy)] text-[13px] font-semibold text-[var(--color-on)]">{i + 1}</span>
          <div className="min-w-0 pt-1">
            <b className="block font-semibold">{l.title && !/^Buổi \d+$/.test(l.title) ? `Buổi ${i + 1} · ${l.title}` : `Buổi ${i + 1}`}</b>
            {l.content ? <p className="mt-0.5 text-[13.5px] text-muted">{l.content}</p> : <p className="mt-0.5 text-[13px] text-faint">Chưa có nội dung</p>}
          </div>
        </li>
      ); })}
    </ol>
  );
}
