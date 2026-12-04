import Link from "next/link";
import { TimelineNow } from "@/components/timeline-now";
import { DAY_END, DAY_START, minText, type Span } from "@/lib/coach-hours";

export type TimelineBusy = { id: string; start: number; end: number; title: string; sub: string; href: string };
export type TimelineRow = { id: string; name: string; note?: string; locked: Span[]; busy: TimelineBusy[] };

const SLOT = 30;

/**
 * Lịch dạy dạng lưới (04/12/2026, chủ sản phẩm — theo màn "Đặt lịch theo sân" của app đặt sân): mỗi dòng một coach, cột là giờ
 * trong ngày (5:00–24:00, ô 30 phút), cuộn ngang; đỏ = buổi đang dạy (bấm mở buổi), xám = coach khoá lịch, trắng = trống.
 * Xem hôm nay thì có vạch giờ hiện tại.
 */
export function CoachTimeline({ rows, today }: { rows: TimelineRow[]; today: boolean }) {
  const n = (DAY_END - DAY_START) / SLOT;
  const pos = (m: number) => `calc(${(m - DAY_START) / SLOT} * var(--slot))`;
  const len = (a: number, b: number) => `calc(${(b - a) / SLOT} * var(--slot))`;
  const first = rows.flatMap((r) => r.busy.map((b) => b.start)).sort((a, b) => a - b)[0] ?? null;
  return (
    <div className="tl card !p-0">
      <div className="tl-scroll">
        <div className="tl-grid" style={{ ["--n" as string]: n }}>
          <div className="tl-head">
            <div className="tl-name">Coach</div>
            <div className="tl-ticks" aria-hidden>
              {Array.from({ length: n }, (_, i) => DAY_START + i * SLOT)
                .filter((m) => m > DAY_START)
                .map((m) => (
                  <span key={m} style={{ left: pos(m) }}>
                    {minText(m).replace(/^0/, "")}
                  </span>
                ))}
            </div>
          </div>
          {rows.map((r) => (
            <div key={r.id} className="tl-row">
              <div className="tl-name">
                <span className="grid size-8 flex-none place-items-center rounded-full bg-[var(--color-chip)] text-[12px] font-semibold max-md:hidden">
                  {r.name.split(/\s+/).slice(-2).map((w) => w[0]).join("").toUpperCase()}
                </span>
                <span className="min-w-0">
                  <b className="block truncate text-[13.5px] font-semibold" title={r.name}>
                    {r.name}
                  </b>
                  {r.note && <small className="block truncate text-[11.5px] text-faint">{r.note}</small>}
                </span>
              </div>
              <div className="tl-track">
                {r.locked.map(([a, b]) => (
                  <i key={`${a}-${b}`} className="tl-lock" style={{ left: pos(a), width: len(a, b) }} title={`Khoá lịch ${minText(a)}–${minText(b)}`} />
                ))}
                {r.busy.map((b) => (
                  <Link key={b.id} href={b.href} className="tl-busy" style={{ left: pos(Math.max(b.start, DAY_START)), width: len(Math.max(b.start, DAY_START), Math.min(b.end, DAY_END)) }} title={`${b.title} · ${b.sub}`}>
                    <b>{b.title}</b>
                    <small>{b.sub}</small>
                  </Link>
                ))}
              </div>
            </div>
          ))}
          <TimelineNow from={DAY_START} to={DAY_END} slot={SLOT} today={today} focus={first} />
        </div>
      </div>
      {rows.length === 0 && <p className="p-5 text-muted">Trung tâm chưa có coach nào.</p>}
    </div>
  );
}
