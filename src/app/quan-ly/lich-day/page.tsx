import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { Icon } from "@/components/icon";
import { SessionCard, sessionState } from "@/components/session-card";
import { CalendarLegend, sessionEvent, WeekCalendar, type CalEvent } from "@/components/week-calendar";
import { can, requirePerm } from "@/lib/auth";
import { monthRange } from "@/lib/money";
import { CLASS_KINDS, formatLabel, type SessionRow } from "@/lib/teaching";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import { addDays, dayLabel, dmy, isDate, nowMs, vnDate, vnIso, vnTime, WEEKDAY_SHORT, weekdayOf, weekStart } from "@/lib/time";

export const metadata = { title: "Lịch dạy" };

const hourOf = (t: string) => Number(t.slice(0, 2)) + Number(t.slice(3, 5)) / 60;
const VIEWS = [
  ["ds", "Danh sách"],
  ["ngay", "Ngày"],
  ["tuan", "Tuần"],
  ["thang", "Tháng"],
] as const;
type View = (typeof VIEWS)[number][0];

/**
 * Lịch dạy (khu Quản lý): toàn bộ buổi dạy của mọi coach, trình bày như "Lịch chơi" của NexusZone Play — số liệu trên cùng,
 * xem Danh sách (nhóm Đang diễn ra / Sắp diễn ra / Đã xong) · Ngày · Tuần · Tháng, lọc coach, trạng thái, tìm theo tên / sân.
 */
export default async function LichDayPage({
  searchParams,
}: {
  searchParams: Promise<{ xem?: string; d?: string; coach?: string; san?: string; tt?: string; q?: string; tuan?: string }>;
}) {
  const sp = await searchParams;
  const session = await requirePerm("lich-trung-tam");
  const Z = session.base;
  const t = await teachingFor(session);
  const today = vnDate();
  const now = nowMs();
  const view: View = VIEWS.some(([k]) => k === sp.xem) ? (sp.xem as View) : sp.tuan ? "tuan" : "ds";
  const anchor = isDate(sp.d) ? sp.d : isDate(sp.tuan) ? sp.tuan : today;
  const ws = weekStart(anchor);
  const month = anchor.slice(0, 7);
  const { from: mFrom, to: mTo } = monthRange(month);
  const gridFrom = weekStart(mFrom);
  const from = [addDays(today, -7), gridFrom, ws, anchor, today.slice(0, 8) + "01"].sort()[0];
  const to = [addDays(today, 32), addDays(gridFrom, 42), addDays(ws, 7), addDays(anchor, 1), monthRange(today.slice(0, 7)).to].sort().at(-1)!;
  const [sessionsAll, slotsAll, venues, classes, enrollments, members] = await Promise.all([
    t.sessionsBetween(vnIso(from, "00:00"), vnIso(to, "00:00")),
    t.freeSlots(),
    t.venues(),
    t.classes(),
    t.enrollments(),
    t.members(),
  ]);
  const people = peopleOf(members);
  const coaches = withRole(people, "coach", "chu");
  const classOf = (id: string | null) => classes.find((c) => c.id === id);
  const venueName = (id: string | null) => venues.find((v) => v.id === id)?.name ?? null;
  const teacherOf = (s: SessionRow) => s.teacher_id ?? classOf(s.class_id)?.main_coach_id ?? null;
  const personName = (id: string | null) => people.find((p) => p.id === id)?.name ?? null;
  const enrolledIn = (classId: string | null) => enrollments.filter((e) => e.class_id === classId && e.status === "dang-hoc").length;
  const titleOf = (s: SessionRow) =>
    s.kind === "hoc-thu" ? `Học thử${s.title ? ` · ${s.title}` : ""}` : `${classOf(s.class_id)?.title ?? s.title ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}` : ""}`;
  const formatOf = (s: SessionRow) =>
    s.kind === "hoc-thu" ? "Học thử" : s.kind === "bu" ? "Học bù" : (formatLabel(classOf(s.class_id)?.format) ?? CLASS_KINDS.find((k) => k.value === classOf(s.class_id)?.kind)?.label ?? "Buổi học");
  const stateOf = (s: SessionRow) => sessionState(s, now, Boolean(classOf(s.class_id)?.is_recruiting), today);
  const q = (sp.q ?? "").trim().toLowerCase();
  const shown = sessionsAll.filter(
    (s) =>
      (!sp.coach || teacherOf(s) === sp.coach) &&
      (!sp.san || s.venue_id === sp.san) &&
      (!q || `${titleOf(s)} ${venueName(s.venue_id) ?? ""} ${personName(teacherOf(s)) ?? ""}`.toLowerCase().includes(q)),
  );
  const href = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ xem: view, d: anchor === today ? undefined : anchor, coach: sp.coach, san: sp.san, tt: sp.tt, q: sp.q, ...patch })) if (v) p.set(k, v);
    return `${Z}/lich-day?${p}`;
  };
  const card = (s: SessionRow) => {
    const c = classOf(s.class_id);
    return (
      <SessionCard
        key={s.id}
        s={s}
        href={`${Z}/lich-day/${s.id}`}
        title={titleOf(s)}
        format={formatOf(s)}
        coach={personName(teacherOf(s))}
        venue={venueName(s.venue_id)}
        enrolled={s.class_id ? enrolledIn(s.class_id) : 1}
        max={c?.max_students ?? null}
        state={stateOf(s)}
      />
    );
  };

  // Số liệu trên cùng (theo bộ lọc coach / sân / tìm kiếm).
  const thisMonth = monthRange(today.slice(0, 7));
  const monthRows = shown.filter((s) => s.status !== "huy" && vnDate(s.starts_at) >= thisMonth.from && vnDate(s.starts_at) < thisMonth.to);
  const week7 = shown.filter((s) => s.status !== "huy" && new Date(s.starts_at).getTime() > now && vnDate(s.starts_at) < addDays(today, 7));
  const liveNow = shown.filter((s) => stateOf(s).key === "dang");
  const toMark = shown.filter((s) => s.status === "du-kien" && new Date(s.ends_at).getTime() < now);

  // Danh sách: Đang diễn ra · Sắp diễn ra (7 ngày) · Đã xong (7 ngày qua).
  const tt = sp.tt === "dang" || sp.tt === "sap" || sp.tt === "xong" ? sp.tt : null;
  const groups = {
    dang: liveNow,
    sap: shown.filter((s) => stateOf(s).key === "sap" && vnDate(s.starts_at) < addDays(today, 7)),
    xong: shown.filter((s) => (stateOf(s).key === "xong" || stateOf(s).key === "huy") && vnDate(s.starts_at) >= addDays(today, -7)).reverse(),
  };
  const later = shown.filter((s) => s.status !== "huy" && vnDate(s.starts_at) >= addDays(today, 7)).length;

  // Tuần (lịch giờ, như trước).
  const slots = sp.san ? slotsAll.filter((s) => s.venue_id === sp.san) : slotsAll;
  const weekRows = shown.filter((s) => vnDate(s.starts_at) >= ws && vnDate(s.starts_at) < addDays(ws, 7));
  const events: CalEvent[] = [
    ...slots.map(
      (s): CalEvent => ({
        id: s.id,
        day: s.weekday - 1,
        start: hourOf(s.start_time),
        end: hourOf(s.end_time),
        startText: s.start_time.slice(0, 5),
        endText: s.end_time.slice(0, 5),
        title: "Giờ rảnh",
        place: venueName(s.venue_id),
        kind: "f",
      }),
    ),
    ...weekRows.map(
      (s): CalEvent => ({
        ...sessionEvent(s, ws),
        title: titleOf(s),
        place: [venueName(s.venue_id), personName(teacherOf(s))].filter(Boolean).join(" · ") || null,
        kind: s.status === "huy" ? "x" : s.kind === "hoc-thu" ? "t" : "c",
        href: `${Z}/lich-day/${s.id}`,
      }),
    ),
  ];
  const selectedDay = ws === weekStart(today) ? weekdayOf(today) - 1 : 0;
  const step = view === "ngay" ? 1 : view === "tuan" ? 7 : 0;
  const prev = view === "thang" ? addDays(mFrom, -1).slice(0, 8) + "01" : addDays(anchor, -step);
  const next = view === "thang" ? mTo : addDays(anchor, step);
  const rangeText =
    view === "ngay" ? dayLabel(anchor) + `/${anchor.slice(0, 4)}` : view === "tuan" ? `${dmy(ws)} – ${dmy(addDays(ws, 6), true)}` : `Tháng ${Number(month.slice(5))}/${month.slice(0, 4)}`;

  return (
    <>
      <PageHead icon="cal" color="cyan" title="Lịch dạy" sub="Toàn bộ buổi dạy của các coach">
        {can(session, "lop-sua") && (
          // trên máy tính nút này có sẵn ở thanh trên cùng; điện thoại không có thanh đó
          <Link href={`${Z}/lich-day/tao`} className="btn primary only-m">
            <Icon name="plus" /> Tạo lịch dạy
          </Link>
        )}
      </PageHead>

      <div className="kpis">
        <div className="kpi card">
          <div className="l">Buổi tháng này</div>
          <div className="v num">{monthRows.length}</div>
          <div className="s">{monthRows.filter((s) => s.status === "da-day").length} buổi đã dạy</div>
        </div>
        <div className="kpi card">
          <div className="l">7 ngày tới</div>
          <div className="v num">{week7.length}</div>
          <div className="s truncate">{week7[0] ? `${dayLabel(vnDate(week7[0].starts_at))} · ${titleOf(week7[0])}` : "Chưa có buổi nào"}</div>
        </div>
        <div className="kpi card">
          <div className="l">Đang diễn ra</div>
          <div className="v num">{liveNow.length}</div>
          <div className="s">{liveNow[0] ? `${titleOf(liveNow[0])} · đến ${vnTime(liveNow[0].ends_at)}` : "Không có buổi nào lúc này"}</div>
        </div>
        <Link href={`${Z}/lich-day/diem-danh`} className="kpi card">
          <div className="l">Chưa điểm danh</div>
          <div className="v num">{toMark.length}</div>
          <div className="s">buổi đã hết giờ nhưng chưa điểm danh</div>
        </Link>
      </div>

      <div className="card mb-4 !p-3">
        <div className="flex flex-wrap items-center gap-2">
          <nav className="seg" aria-label="Kiểu xem">
            {VIEWS.map(([k, label]) => (
              <Link key={k} href={href({ xem: k })} className={view === k ? "on" : ""} aria-current={view === k ? "page" : undefined}>
                {label}
              </Link>
            ))}
          </nav>
          <form className="flex min-w-[200px] flex-1 items-center gap-2" role="search">
            <input type="hidden" name="xem" value={view} />
            {sp.coach && <input type="hidden" name="coach" value={sp.coach} />}
            {sp.tt && <input type="hidden" name="tt" value={sp.tt} />}
            <input name="q" defaultValue={sp.q ?? ""} className="input !h-10" placeholder="Tìm theo tên lớp, sân, coach…" aria-label="Tìm buổi dạy" />
          </form>
          {coaches.length > 1 && (
            <form>
              <input type="hidden" name="xem" value={view} />
              {sp.q && <input type="hidden" name="q" value={sp.q} />}
              <select name="coach" defaultValue={sp.coach ?? ""} className="input !h-10 !w-auto" aria-label="Lọc theo coach" title="Lọc theo coach">
                <option value="">Mọi coach</option>
                {coaches.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <button className="btn sm ml-1">Lọc</button>
            </form>
          )}
        </div>
        {view === "ds" && (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {(
              [
                [null, "Tất cả", groups.dang.length + groups.sap.length + groups.xong.length],
                ["dang", "Đang diễn ra", groups.dang.length],
                ["sap", "Sắp diễn ra", groups.sap.length],
                ["xong", "Đã xong", groups.xong.length],
              ] as const
            ).map(([k, label, n]) => (
              <Link key={label} href={href({ tt: k ?? undefined })} className={`chip ${tt === k ? "on" : ""}`}>
                {label} {n}
              </Link>
            ))}
          </div>
        )}
      </div>

      {view !== "ds" && (
        <div className="mb-3.5 flex flex-wrap items-center gap-2">
          <Link href={href({ d: prev })} className="btn sm" aria-label="Trước">
            ‹
          </Link>
          <Link href={href({ d: undefined })} className="btn sm">
            Hôm nay
          </Link>
          <Link href={href({ d: next })} className="btn sm" aria-label="Sau">
            ›
          </Link>
          <b className="ml-2 font-semibold">{rangeText}</b>
        </div>
      )}

      {view === "ds" && (
        <div className="grid gap-6">
          {(
            [
              ["dang", "Đang diễn ra", "bg-[#1f7a4a]"],
              ["sap", "Sắp diễn ra · 7 ngày tới", "bg-[#2563eb]"],
              ["xong", "Đã xong · 7 ngày qua", "bg-[var(--color-faint)]"],
            ] as const
          )
            .filter(([k]) => !tt || tt === k)
            .map(([k, label, dot]) => (
              <details key={k} open={k !== "xong" || tt === "xong"} className="group">
                <summary className="mb-3 flex cursor-pointer list-none items-center gap-2 font-semibold">
                  <Icon name="chevron" size={14} className="transition-transform group-open:rotate-90" />
                  <i className={`size-2.5 rounded-full ${dot}`} />
                  {label} ({groups[k].length})
                </summary>
                {groups[k].length === 0 ? <p className="sub pl-6">Không có buổi nào.</p> : <div className="grid gap-3 lg:grid-cols-2">{groups[k].map(card)}</div>}
              </details>
            ))}
          {!tt && later > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="sub">Còn {later} buổi sau 7 ngày tới.</span>
              <Link href={href({ xem: "thang" })} className="btn">
                Xem lịch tháng
              </Link>
            </div>
          )}
        </div>
      )}

      {view === "ngay" && (
        <div className="grid gap-3 lg:grid-cols-2">
          {shown.filter((s) => vnDate(s.starts_at) === anchor).length === 0 && <p className="sub">Không có buổi nào trong ngày.</p>}
          {shown.filter((s) => vnDate(s.starts_at) === anchor).map(card)}
        </div>
      )}

      {view === "tuan" && (
        <>
          <WeekCalendar weekStartDate={ws} events={events} today={today} selectedDay={selectedDay} dayHref={(d) => href({ xem: "ngay", d: addDays(ws, d) })} />
          <CalendarLegend items={["c", "t", "f", "x"]} />
        </>
      )}

      {view === "thang" && (
        <div className="monthgrid card !p-0">
          {WEEKDAY_SHORT.map((w) => (
            <div key={w} className="mh">
              {w}
            </div>
          ))}
          {Array.from({ length: 42 }, (_, i) => addDays(gridFrom, i))
            .filter((d, i) => i < 35 || d < mTo)
            .map((d) => {
              const rows = shown.filter((s) => vnDate(s.starts_at) === d && s.status !== "huy");
              return (
                <Link key={d} href={href({ xem: "ngay", d })} className={`md ${d.slice(0, 7) !== month ? "out" : ""} ${d === today ? "today" : ""}`}>
                  <b className="num">{Number(d.slice(8, 10))}</b>
                  {rows.slice(0, 3).map((s) => (
                    <span key={s.id} className={`mchip ${stateOf(s).cls}`}>
                      {vnTime(s.starts_at)} {titleOf(s)}
                    </span>
                  ))}
                  {rows.length > 3 && <span className="sub">+{rows.length - 3} buổi</span>}
                </Link>
              );
            })}
        </div>
      )}

      <p className="mt-4 text-xs text-faint">
        Giờ rảnh hằng tuần (học viên đặt lịch 1-1) khai ở{" "}
        <Link href={`${Z}/lich-day/gio-ranh`} className="font-semibold text-navy">
          Lịch rảnh 1-1
        </Link>
        {" · "}
        <Link href={`${Z}/lich-day/diem-danh`} className="font-semibold text-navy">
          Điểm danh
        </Link>
        .
      </p>
    </>
  );
}
