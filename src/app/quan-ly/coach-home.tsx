import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { TickRing } from "@/components/tick-ring";
import type { Session } from "@/lib/auth";
import { MaybeLink } from "@/components/maybe-link";
import { canOpen } from "@/lib/access";
import { attendanceOf, sessionsLeft } from "@/lib/teaching";
import { teachingFor } from "@/lib/teaching-data";
import { addDays, dayLabel, dmy, nowMs, vnDate, vnIso, vnTime } from "@/lib/time";

const MONTHS = ["", "Th1", "Th2", "Th3", "Th4", "Th5", "Th6", "Th7", "Th8", "Th9", "Th10", "Th11", "Th12"];

/**
 * Trang chủ khu Coach theo mẫu Tutelo: học viên của tôi (danh sách dạng hàng), lịch dạy (buổi tới + thẻ ngày),
 * cột phải xám: lớp của tôi, vòng tiến độ buổi dạy trong tháng.
 */
export async function CoachHome({ session }: { session: Session }) {
  const Z = session.base;
  // Không hiện link tới trang người này không vào được (trợ giảng không có trang học viên / lớp).
  const seeStudents = canOpen(session, `${Z}/hoc-vien`);
  const seeClasses = canOpen(session, `${Z}/khoa-hoc`);
  const t = await teachingFor(session);
  const today = vnDate();
  const monthStart = `${today.slice(0, 8)}01`;
  const nextMonth = addDays(`${today.slice(0, 8)}28`, 7).slice(0, 8) + "01";
  const [students, classes, venues, enrollments, attendance, month, soon] = await Promise.all([
    t.students(),
    t.classes(),
    t.venues(),
    t.enrollments(),
    t.attendanceAll(),
    t.sessionsBetween(vnIso(monthStart, "00:00"), vnIso(nextMonth, "00:00")),
    t.sessionsBetween(vnIso(today, "00:00"), vnIso(addDays(today, 30), "00:00")),
  ]);
  const me = session.userId;
  const mine = (s: { teacher_id: string | null; assistant_id: string | null }) => s.teacher_id === me || s.assistant_id === me;
  const now = nowMs();
  const upcoming = soon.filter((s) => s.status !== "huy" && mine(s) && new Date(s.ends_at).getTime() >= now).slice(0, 3);
  const next = upcoming[0];
  const monthMine = month.filter((s) => s.status !== "huy" && mine(s));
  const taught = monthMine.filter((s) => s.status === "da-day").length;
  const pct = monthMine.length ? Math.round((taught / monthMine.length) * 100) : 0;
  const unmarked = monthMine.filter((s) => s.status !== "da-day" && new Date(s.ends_at).getTime() < now).length;
  const classOf = (id: string | null) => classes.find((c) => c.id === id);
  const venueOf = (id: string | null) => venues.find((v) => v.id === id)?.name;
  const classSessions = await t.sessionsOfClasses([...new Set(enrollments.map((e) => e.class_id).filter((x): x is string => Boolean(x)))]);
  const sessionClass = new Map(classSessions.filter((s) => s.status !== "huy").map((s) => [s.id, s.class_id]));
  const enrolledIn = (classId: string | null) => enrollments.filter((e) => e.class_id === classId && e.status === "dang-hoc").length;
  const title = (s: (typeof soon)[number]) => (s.kind === "hoc-thu" ? `Học thử · ${s.title ?? ""}` : `${classOf(s.class_id)?.title ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}` : ""}`);

  const rows = enrollments
    .filter((e) => e.status === "dang-hoc")
    .map((e) => {
      const st = students.find((x) => x.id === e.student_id);
      const used = attendanceOf(e, attendance, (sid) => sessionClass.get(sid));
      return { e, st, cls: classOf(e.class_id), done: used.filter((a) => a.status === "co-mat").length, left: sessionsLeft(e.sessions_total, used) };
    })
    .filter((r) => r.st)
    .slice(0, 6);
  const activeClasses = classes.filter((c) => c.status === "dang-dien-ra" || c.status === "sap-dien-ra");

  return (
    <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid min-w-0 gap-9">
        <section>
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="h2 !mb-0">Học viên của tôi</h2>
            {seeStudents && (
              <Link href={`${Z}/hoc-vien`} className="btn">
                Tất cả lớp <Icon name="chevron" size={14} className="rotate-90" />
              </Link>
            )}
          </div>
          {rows.length === 0 && <p className="sub px-4 py-3">Chưa có học viên nào trong lớp của bạn.</p>}
          {rows.map((r, i) => (
            <MaybeLink key={r.e.id} href={seeStudents && `${Z}/hoc-vien/${r.st!.id}`} className={`trow grid-cols-[48px_minmax(0,1fr)_auto_36px] md:grid-cols-[48px_minmax(0,1.3fr)_minmax(0,1fr)_110px_36px] ${i === 0 ? "on" : ""}`}>
              <Avatar name={r.st!.full_name} size={44} soft />
              <span className="min-w-0">
                <b className="block truncate">{r.st!.full_name}</b>
                <span className="sub block truncate">{r.cls?.title ?? "—"}</span>
              </span>
              <span className="hide-m text-[13.5px] text-muted">Đã học {r.done} buổi</span>
              <span className="num text-right text-[13.5px]">{r.left != null ? `Còn ${r.left} buổi` : "Theo buổi"}</span>
              <span className="kebab" aria-hidden>
                <Icon name="more" size={18} />
              </span>
            </MaybeLink>
          ))}
        </section>

        <section>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="h2 !mb-0">Lịch dạy</h2>
            <div className="flex items-center gap-3">
              <span className="hide-m text-[14px] text-muted">{dmy(today, true)}</span>
              <Link href={`${Z}/lich-day/cua-toi`} className="btn primary">
                Cả tuần <Icon name="chevron" size={14} className="rotate-90" />
              </Link>
            </div>
          </div>
          {!next ? (
            <p className="sub">Không có buổi dạy nào trong 30 ngày tới.</p>
          ) : (
            <div className="grid gap-5 md:grid-cols-[220px_minmax(0,1fr)]">
              <div className="flex flex-col items-center rounded-[22px] bg-[#f1f2f5] p-5 text-center">
                <span className="ricon !size-16">
                  <Icon name="users" size={24} />
                </span>
                <b className="mt-3 font-semibold">{classOf(next.class_id)?.title ?? title(next)}</b>
                <span className="sub mt-1">{[venueOf(next.venue_id), `${next.class_id ? enrolledIn(next.class_id) : 1} học viên`].filter(Boolean).join(" · ")}</span>
                <Link href={`${Z}/lich-day/${next.id}`} className="btn primary mt-4">
                  Điểm danh
                </Link>
                {next.class_id && seeClasses && (
                  <Link href={`${Z}/khoa-hoc/${next.class_id}`} className="mt-2 text-[13px] text-muted underline underline-offset-2">
                    Xem lớp
                  </Link>
                )}
              </div>
              <div className="grid content-start gap-3">
                {upcoming.map((s, i) => {
                  const d = vnDate(s.starts_at);
                  return (
                    <Link key={s.id} href={`${Z}/lich-day/${s.id}`} className="flex items-center justify-between gap-4">
                      <span className={`dcard ${i === 0 ? "on" : ""}`}>
                        <b>{d.slice(8, 10)}</b>
                        <span>
                          <small>{MONTHS[Number(d.slice(5, 7))]}</small>
                          {dayLabel(d).split(",")[0]}
                        </span>
                      </span>
                      <span className="min-w-0 flex-1 truncate text-right text-[14px] md:text-left">
                        <span className="hide-m block truncate text-muted">{title(s)}</span>
                      </span>
                      <span className="num text-[14px]">
                        {vnTime(s.starts_at)}–{vnTime(s.ends_at)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      <aside className="gpanel">
        <div>
          <h2 className="h2">Lớp của tôi</h2>
          {activeClasses.length === 0 && <p className="sub">Chưa có lớp nào đang diễn ra.</p>}
          {activeClasses.slice(0, 5).map((c) => (
            <MaybeLink key={c.id} href={seeClasses && `${Z}/khoa-hoc/${c.id}`} className="flex items-center gap-3 py-2.5">
              <span className="ricon">
                <Icon name="book" size={18} />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate font-medium">{c.title}</b>
                <span className="sub block truncate">{c.schedule_text || `${enrolledIn(c.id)} học viên`}</span>
              </span>
              <span className="kebab" aria-hidden>
                <Icon name="more" size={18} />
              </span>
            </MaybeLink>
          ))}
        </div>
        <div>
          <h2 className="h2">Tiến độ tháng</h2>
          <TickRing pct={pct} sub={`${taught}/${monthMine.length} buổi đã dạy`} />
          <div className="mt-5 text-[13px] text-muted">Đã dạy</div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[#dde2ea]" aria-hidden>
            <div className="h-full rounded-full bg-navy" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-3 grid gap-1.5 text-[13px]">
            <span className="text-muted">{unmarked ? `${unmarked} buổi đã qua chưa điểm danh` : "Không còn buổi nào chưa điểm danh"}</span>
            {next && (
              <Link href={`${Z}/lich-day/${next.id}`} className="flex items-center gap-1.5 font-medium">
                Buổi tới: {dayLabel(vnDate(next.starts_at)).split(",")[0]} {dmy(vnDate(next.starts_at))}, {vnTime(next.starts_at)} <Icon name="right" size={15} />
              </Link>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}
