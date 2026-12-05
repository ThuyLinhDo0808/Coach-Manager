import Link from "next/link";
import { Icon } from "@/components/icon";
import { coachLabel } from "@/lib/portal";
import { addDays, dayLabel, dmy, nowMs, vnDate, vnTime } from "@/lib/time";
import { portalContext } from "../../_ui/context";
import { weekdayOf, WEEKDAYS } from "../../_ui/helpers";
import { ATT, SessionRow, title } from "../../_ui/parts";

export const metadata = { title: "Lịch học" };

const VIEWS = [
  ["tuan", "Tuần này"],
  ["sap-toi", "Sắp diễn ra"],
  ["lich-su", "Lịch sử"],
] as const;

/** Lịch học (mẫu Tutelo "Schedule"): tuần dạng lịch, các buổi sắp tới (báo nghỉ / đi học lại), lịch sử có điểm danh. */
export default async function StudentSchedule({ searchParams }: { searchParams: Promise<{ xem?: string; tuan?: string }> }) {
  const sp = await searchParams;
  const { center } = await portalContext();
  if (!center) return null;
  const view = VIEWS.some(([k]) => k === sp.xem) ? sp.xem! : "tuan";
  const now = nowMs();
  const today = vnDate();
  const offset = Math.max(-8, Math.min(8, Number(sp.tuan) || 0));
  const monday = addDays(today, -(weekdayOf(today) - 1) + offset * 7);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const upcoming = center.sessions.filter((s) => new Date(s.ends_at).getTime() >= now);
  const past = center.sessions.filter((s) => new Date(s.ends_at).getTime() < now).reverse();

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <nav className="seg" aria-label="Xem lịch">
          {VIEWS.map(([k, label]) => (
            <Link key={k} href={`/hoc-vien/lich?xem=${k}`} className={view === k ? "on" : ""} aria-current={view === k ? "page" : undefined}>
              {label}
              {k === "sap-toi" && upcoming.length ? ` ${upcoming.length}` : ""}
            </Link>
          ))}
        </nav>
        {view === "tuan" && (
          <div className="flex items-center gap-2">
            <Link href={`/hoc-vien/lich?xem=tuan&tuan=${offset - 1}`} className="iconbtn" aria-label="Tuần trước">
              <Icon name="left" size={16} />
            </Link>
            <Link href="/hoc-vien/lich?xem=tuan" className="btn sm">
              {dmy(week[0])} – {dmy(week[6])}
            </Link>
            <Link href={`/hoc-vien/lich?xem=tuan&tuan=${offset + 1}`} className="iconbtn" aria-label="Tuần sau">
              <Icon name="right" size={16} />
            </Link>
          </div>
        )}
      </div>

      {view === "tuan" && (
        <div className="weekgrid">
          {week.map((d, i) => {
            const items = center.sessions.filter((s) => vnDate(s.starts_at) === d);
            return (
              <div key={d} className={`day ${d === today ? "today" : ""}`}>
                <div className="head">
                  <small>{WEEKDAYS[i + 1]}</small>
                  <b className="num">{d.slice(8, 10)}</b>
                </div>
                {items.length === 0 && <span className="sub px-1">—</span>}
                {items.map((s) => {
                  const att = s.status === "huy" ? (["Buổi huỷ", "n"] as const) : s.attendance ? ATT[s.attendance] : null;
                  return (
                    <Link key={s.id} href="/hoc-vien/lich?xem=sap-toi" className={`chipsess ${s.status === "huy" ? "off" : ""}`}>
                      <b className="num">{vnTime(s.starts_at)}–{vnTime(s.ends_at)}</b>
                      <span className="truncate">{title(s)}</span>
                      <span className="sub truncate">{[s.venue_name, coachLabel(s.teacher_name)].filter(Boolean).join(" · ")}</span>
                      {att && <span className={`pill ${att[1]} mt-1 w-fit`}>{att[0]}</span>}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </div>
      )}

      {view === "sap-toi" && (
        <section className="card">
          <p className="sub mb-3">
            Báo nghỉ trước {center.notice_hours} giờ để không mất buổi. Báo sau hạn vẫn được ghi nhưng tính như vắng; báo nhầm thì bấm “Đi học lại”.
          </p>
          {upcoming.length === 0 && <p className="sub py-3">Chưa có buổi nào trong 60 ngày tới.</p>}
          {upcoming.map((s, i) => (
            <SessionRow key={s.id} s={s} noticeHours={center.notice_hours} now={now} first={i === 0} />
          ))}
        </section>
      )}

      {view === "lich-su" && (
        <section className="card">
          {past.length === 0 && <p className="sub py-3">Chưa có buổi nào trong 60 ngày qua.</p>}
          {past.length > 0 && <p className="sub mb-2">Muốn chấm sao sân, coach và khoá học, bạn vào mục Khoá học › Đánh giá.</p>}
          {past.map((s) => {
            const att = s.status === "huy" ? (["Buổi huỷ", "n"] as const) : s.attendance ? ATT[s.attendance] : null;
            return (
              <div key={s.id} className="trow grid-cols-[56px_minmax(0,1fr)_auto] !px-3">
                <div className="datebox soft">
                  <small>{dayLabel(vnDate(s.starts_at)).split(",")[0]}</small>
                  <b className="num">{dmy(vnDate(s.starts_at))}</b>
                </div>
                <div className="min-w-0">
                  <div className="truncate font-medium">{title(s)}</div>
                  <div className="sub truncate">{[vnTime(s.starts_at), s.venue_name, coachLabel(s.teacher_name)].filter(Boolean).join(" · ")}</div>
                </div>
                <span className="flex flex-col items-end gap-1">
                  {att ? <span className={`pill ${att[1]}`}>{att[0]}</span> : <span className="text-faint">—</span>}
                </span>
              </div>
            );
          })}
        </section>
      )}
    </>
  );
}
