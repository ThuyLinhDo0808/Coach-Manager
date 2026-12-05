import { redirect } from "next/navigation";
import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { CoachTimeline, type TimelineRow } from "@/components/coach-timeline";
import { DateJump } from "@/components/date-jump";
import { Icon } from "@/components/icon";
import { can, requirePerm } from "@/lib/auth";
import { lockedSpans, spanOf } from "@/lib/coach-hours";
import { getCoachHours, schedulesOf } from "@/lib/coach-hours-data";
import type { SessionRow } from "@/lib/teaching";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import { addDays, isDate, vnDate, vnIso, vnTime, WEEKDAY_SHORT, weekdayOf } from "@/lib/time";

export const metadata = { title: "Lịch dạy" };

/**
 * Lịch dạy (khu Quản lý, 04/12/2026 — chủ sản phẩm chọn theo màn "Đặt lịch theo sân"): mặc định là lưới **coach × giờ** của một ngày
 * (tháng / năm, dải 7 ngày chuyển qua lại, mỗi dòng một coach, ô 30 phút, vạch giờ hiện tại): đỏ = khoá đang dạy, xám = coach khoá lịch
 * (ngoài khung giờ dạy coach khai báo hoặc khoá theo ngày), trắng = trống. Danh sách khoá học ở trang riêng `/khoa-hoc`.
 */
export default async function LichDayPage({
  searchParams,
}: {
  searchParams: Promise<{ xem?: string; d?: string; tu?: string }>;
}) {
  const sp = await searchParams;
  const session = await requirePerm("lich-trung-tam");
  const Z = session.base;
  const t = await teachingFor(session);
  const today = vnDate();
  // Tab "Danh sách khoá" đã bỏ (chủ sản phẩm 05/12/2026): danh sách khoá học chỉ còn ở Lịch › Danh sách khoá học.
  if (sp.xem === "ds") redirect(`${Z}/khoa-hoc`);
  const [classes, members] = await Promise.all([t.classes(), t.members()]);
  const people = peopleOf(members);
  const coaches = withRole(people, "coach", "chu");
  const classOf = (id: string | null) => classes.find((c) => c.id === id);
  const teacherOf = (s: SessionRow) => s.teacher_id ?? classOf(s.class_id)?.main_coach_id ?? null;
  const titleOf = (s: SessionRow) =>
    s.kind === "hoc-thu" ? `Học thử${s.title ? ` · ${s.title}` : ""}` : `${classOf(s.class_id)?.title ?? s.title ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}` : ""}`;
  const head = (
    <PageHead icon="cal" color="cyan" title="Lịch dạy" sub="Lịch từng coach theo giờ — đỏ: đang dạy · xám: khoá lịch · trắng: trống">
      {can(session, "lop-sua") && (
        // trên máy tính nút này có sẵn ở thanh trên cùng; điện thoại không có thanh đó
        <Link href={`${Z}/lich-day/tao`} className="btn primary only-m">
          <Icon name="plus" /> Tạo khoá học
        </Link>
      )}
    </PageHead>
  );

  // ---------------------------------------------------------------- lưới coach × giờ
    const day = isDate(sp.d) ? sp.d : today;
    const stripFrom = isDate(sp.tu) && sp.tu <= day && day < addDays(sp.tu, 7) ? sp.tu : day;
    const days = Array.from({ length: 7 }, (_, i) => addDays(stripFrom, i));
    const [sessions, venues, hrs] = await Promise.all([
      t.sessionsBetween(vnIso(stripFrom, "00:00"), vnIso(addDays(stripFrom, 7), "00:00")),
      t.venues(),
      getCoachHours(session.coach.id, { fromDay: stripFrom }),
    ]);
    const venueName = (id: string | null) => venues.find((v) => v.id === id)?.name ?? null;
    const live = sessions.filter((s) => s.status !== "huy");
    const schedules = schedulesOf(coaches.map((c) => c.id), hrs, [], classes);
    const rows: TimelineRow[] = coaches.map((c, i) => ({
      id: c.id,
      name: c.name,
      note: hrs.ok && schedules[i].hours.length === 0 ? "Chưa khai báo giờ dạy" : undefined,
      locked: lockedSpans(schedules[i], day),
      busy: live
        .filter((s) => vnDate(s.starts_at) === day && teacherOf(s) === c.id)
        .map((s) => {
          const [a, b] = spanOf(vnTime(s.starts_at), vnTime(s.ends_at));
          return { id: s.id, start: a, end: b, title: titleOf(s), sub: [`${vnTime(s.starts_at)}–${vnTime(s.ends_at)}`, venueName(s.venue_id)].filter(Boolean).join(" · "), href: `${Z}/lich-day/${s.id}` };
        }),
    }));
    const href = (d: string, tu = stripFrom) => `${Z}/lich-day?${new URLSearchParams({ d, tu })}`;
    return (
      <>
        {head}
        <div className="card mb-3 !p-3">
          <div className="mb-2.5 flex items-center gap-2">
            <DateJump label={`Tháng ${Number(day.slice(5, 7))}, ${day.slice(0, 4)}`} value={day} hrefOf={`${Z}/lich-day?d=__D__`} />
            <span className="ml-auto flex gap-1.5">
              {day !== today && (
                <Link href={`${Z}/lich-day`} className="btn sm">
                  Hôm nay
                </Link>
              )}
              <Link href={href(addDays(stripFrom, -7), addDays(stripFrom, -7))} className="btn sm" aria-label="7 ngày trước">
                ‹
              </Link>
              <Link href={href(addDays(stripFrom, 7), addDays(stripFrom, 7))} className="btn sm" aria-label="7 ngày sau">
                ›
              </Link>
            </span>
          </div>
          <nav className="week tl-week" aria-label="Chọn ngày">
            {days.map((d) => (
              <Link key={d} href={href(d)} className={d === day ? "on" : ""} aria-current={d === day ? "date" : undefined}>
                {d === today ? "Hôm nay" : WEEKDAY_SHORT[weekdayOf(d) - 1]}
                <b className="num">{d.slice(8, 10)}/{d.slice(5, 7)}</b>
                <i className={live.some((s) => vnDate(s.starts_at) === d) ? "has" : ""} />
              </Link>
            ))}
          </nav>
        </div>
        <div className="tl-legend mb-3">
          <span><i style={{ background: "var(--color-card)" }} />Trống</span>
          <span><i style={{ background: "var(--color-busy)", borderColor: "transparent" }} />Đang dạy</span>
          <span><i style={{ background: "var(--color-lock)", borderColor: "transparent" }} />Khoá lịch (ngoài giờ dạy / coach nghỉ)</span>
        </div>
        {!hrs.ok && (
          <p className="mb-3 rounded-[12px] bg-[var(--color-warnbg)] px-3 py-2 text-[13.5px]">
            Database chưa có khung giờ dạy (chạy migration <code>20270103000000_coach_hours.sql</code>) — lưới chỉ hiện buổi đang dạy.
          </p>
        )}
        <CoachTimeline rows={rows} today={day === today} />
        <p className="sub mt-2">Coach khai báo khung giờ nhận dạy và ngày nghỉ ở Lịch dạy › Khung giờ dạy; chưa khai báo thì coi như trống cả ngày.</p>
      </>
    );
}
