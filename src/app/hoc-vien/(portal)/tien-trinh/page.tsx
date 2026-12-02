import { getProgress } from "@/lib/student";
import { addDays, dmy, vnDate } from "@/lib/time";
import { portalContext } from "../../_ui/context";
import { hm, streakWeeks, weekdayOf } from "../../_ui/helpers";
import { Feedback, Skills } from "../../_ui/parts";
import { WeekGoal } from "../../_ui/week-goal";

export const metadata = { title: "Tiến trình" };

/** Tiến trình (mẫu Tutelo "Progress"): giờ học, chuỗi tuần, biểu đồ 12 tuần, mục tiêu tuần, DUPR + kỹ năng, nhận xét. */
export default async function StudentProgress() {
  const { center } = await portalContext();
  if (!center) return null;
  const today = vnDate();
  const prog = (await getProgress()).find((p) => p.coach_id === center.coach_id);
  const monday = addDays(today, -(weekdayOf(today) - 1));
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const w = addDays(monday, (i - 11) * 7);
    const row = prog?.weeks.find((x) => x.week === w);
    return { week: w, minutes: row?.minutes ?? 0, sessions: row?.sessions ?? 0 };
  });
  const max = Math.max(60, ...weeks.map((w) => w.minutes));
  const streak = prog ? streakWeeks(prog.weeks, today) : 0;
  const { dupr_start: start, dupr_current: cur } = center.student;
  const avg = weeks.reduce((n, w) => n + w.minutes, 0) / 12;

  return (
    <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="grid min-w-0 gap-9">
        <section className="rounded-[20px] bg-[var(--color-card)] shadow-[var(--ring)]">
          <div className="kstrip !border-b-0">
            <a>
              <span className="l">Giờ đã học</span>
              <b>{prog ? hm(prog.total_minutes) : "0 giờ"}</b>
              <span className="s">{prog?.total_sessions ?? 0} buổi có mặt</span>
            </a>
            <a>
              <span className="l">Chuỗi tuần học</span>
              <b>{streak}</b>
              <span className="s">tuần liên tiếp</span>
            </a>
            <a>
              <span className="l">Trung bình</span>
              <b>{hm(Math.round(avg))}</b>
              <span className="s">mỗi tuần (12 tuần)</span>
            </a>
            <a>
              <span className="l">DUPR</span>
              <b>{cur ?? "—"}</b>
              <span className="s">{start != null && cur != null && cur !== start ? `${cur > start ? "+" : ""}${Math.round((cur - start) * 100) / 100} từ lúc vào học` : "hiện tại"}</span>
            </a>
          </div>
        </section>

        <section>
          <h2 className="h2">Giờ học 12 tuần</h2>
          <div className="bars wk12 !grid-cols-12" role="img" aria-label="Số giờ học mỗi tuần trong 12 tuần gần nhất">
            {weeks.map((w, i) => (
              <div key={w.week} className={`col ${i === 11 ? "now" : ""}`} title={`Tuần ${dmy(w.week)}: ${hm(w.minutes)}, ${w.sessions} buổi`}>
                <div className="stack">
                  <span className="d" style={{ height: `${(w.minutes / max) * 100}%` }} />
                </div>
                <span className="x">{dmy(w.week).slice(0, 5)}</span>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="h2">Trình độ & kỹ năng</h2>
          <Skills center={center} />
        </section>

        <section>
          <h2 className="h2">Nhận xét của coach</h2>
          <Feedback center={center} />
        </section>
      </div>

      <aside className="gpanel">
        <div>
          <h2 className="h2">Mục tiêu tuần</h2>
          <WeekGoal done={weeks[11].sessions} />
        </div>
      </aside>
    </div>
  );
}
