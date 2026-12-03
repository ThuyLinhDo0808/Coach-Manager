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
 * xem Danh sách (theo khoá học: Đang diễn ra / Đã xong khi hết buổi) · Ngày · Tuần · Tháng, lọc coach, trạng thái, tìm theo tên / sân.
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
  const toMark = shown.filter((s) => s.status === "du-kien" && new Date(s.ends_at).getTime() < now);

  // Danh sách theo khoá học (03/12/2026): mỗi lớp là một khoá N buổi — chỉ "Đã xong" khi đã qua hết các buổi.
  const tt = sp.tt === "dang" || sp.tt === "sap" || sp.tt === "xong" ? sp.tt : null;
  const liveClasses = classes.filter(
    (c) =>
      c.status !== "huy" &&
      (!sp.coach || c.main_coach_id === sp.coach) &&
      (!sp.san || c.venue_id === sp.san) &&
      (!q || `${c.title} ${venueName(c.venue_id) ?? ""} ${personName(c.main_coach_id) ?? ""}`.toLowerCase().includes(q)),
  );
  const classSessions = await t.sessionsOfClasses(liveClasses.map((c) => c.id));
  const courses = liveClasses.map((c) => {
    const rows = classSessions.filter((s) => s.class_id === c.id && s.status !== "huy" && s.kind !== "hoc-thu" && s.kind !== "bu");
    const done = rows.filter((s) => s.status === "da-day" || new Date(s.ends_at).getTime() < now).length;
    const nextRow = rows.find((s) => !(s.status === "da-day" || new Date(s.ends_at).getTime() < now)) ?? null;
    const live = rows.some((s) => s.status !== "da-day" && new Date(s.starts_at).getTime() <= now && new Date(s.ends_at).getTime() >= now);
    // Đang diễn ra = đã học buổi đầu; chưa tới buổi đầu là Sắp diễn ra (03/12/2026).
    const started = rows.some((s) => s.status === "da-day" || new Date(s.starts_at).getTime() <= now);
    const key: "dang" | "sap" | "xong" = rows.length > 0 && done === rows.length ? "xong" : started ? "dang" : "sap";
    return { c, rows, done, next: nextRow, live, key, last: rows.at(-1) ?? null };
  });
  const byNext = (a: (typeof courses)[number], b: (typeof courses)[number]) => (a.next?.starts_at ?? "9").localeCompare(b.next?.starts_at ?? "9");
  const groups = {
    dang: courses.filter((x) => x.key === "dang").sort(byNext),
    sap: courses.filter((x) => x.key === "sap").sort(byNext),
    xong: courses.filter((x) => x.key === "xong").sort((a, b) => (b.last?.starts_at ?? "").localeCompare(a.last?.starts_at ?? "")),
  };
  // Khoá học tháng này: khoá có ít nhất một buổi (chưa huỷ) trong tháng hiện tại.
  const monthCourses = courses.filter((x) => x.rows.some((s) => vnDate(s.starts_at) >= thisMonth.from && vnDate(s.starts_at) < thisMonth.to));
  const trials = shown.filter((s) => s.kind === "hoc-thu" && s.status !== "huy" && new Date(s.ends_at).getTime() >= now && vnDate(s.starts_at) < addDays(today, 14));
  const courseCard = (x: (typeof courses)[number]) => {
    const d = x.next ? vnDate(x.next.starts_at) : x.last ? vnDate(x.last.starts_at) : null;
    const cls = x.key === "xong" ? "is-done" : x.live ? "is-live" : "";
    const label = x.key === "xong" ? "Đã xong" : x.key === "sap" ? "Sắp diễn ra" : x.live ? "Đang dạy" : "Đang diễn ra";
    const total = x.rows.length;
    return (
      <Link key={x.c.id} href={`${Z}/khoa-hoc/${x.c.id}`} className={`evt ${cls}`}>
        <span className="day">
          {d ? (
            <>
              <small>{x.key === "xong" ? "Kết thúc" : x.key === "sap" ? "Khai giảng" : x.next ? "Buổi tới" : ""}</small>
              <b className="num">{Number(d.slice(8, 10))}</b>
              <small>
                {d.slice(5, 7)}/{d.slice(0, 4)}
              </small>
            </>
          ) : (
            <small>Chưa có lịch</small>
          )}
        </span>
        <span className="body">
          <span className="flex items-start justify-between gap-2">
            <b className="min-w-0 truncate text-[15px] font-semibold">{x.c.title}</b>
            <span className="pill n flex-none">{formatLabel(x.c.format) ?? CLASS_KINDS.find((k) => k.value === x.c.kind)?.label ?? "Lớp"}</span>
          </span>
          <span className={`state ${cls}`}>{label}</span>
          <span className="block truncate text-[13.5px]">
            {x.next ? `Buổi ${x.done + 1}: ${dayLabel(vnDate(x.next.starts_at))} · ${vnTime(x.next.starts_at)}–${vnTime(x.next.ends_at)}` : x.key === "xong" ? `Đã dạy đủ ${total} buổi` : "Chưa xếp buổi nào"}
            {venueName(x.c.venue_id) ? ` · ${venueName(x.c.venue_id)}` : ""}
          </span>
          <span className="sub block truncate">
            HLV phụ trách: {personName(x.c.main_coach_id) ?? "chưa phân"} · {enrolledIn(x.c.id)} học viên
          </span>
          <span className="meter" aria-label={`Đã học ${x.done}/${total} buổi`}>
            <span className="bar">
              <i style={{ width: `${total ? Math.round((x.done / total) * 100) : 0}%` }} />
            </span>
            <small className="num">
              {x.done}/{total} buổi
            </small>
          </span>
        </span>
      </Link>
    );
  };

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
      <PageHead icon="cal" color="cyan" title="Lịch dạy" sub="Các khoá học và buổi dạy của trung tâm">
        {can(session, "lop-sua") && (
          // trên máy tính nút này có sẵn ở thanh trên cùng; điện thoại không có thanh đó
          <Link href={`${Z}/lich-day/tao`} className="btn primary only-m">
            <Icon name="plus" /> Tạo khoá học
          </Link>
        )}
      </PageHead>

      <div className="kpis">
        <div className="kpi card">
          <div className="l">Khoá học tháng này</div>
          <div className="v num">{monthCourses.length}</div>
          <div className="s truncate">
            {groups.dang.length} đang diễn ra · {groups.sap.length} sắp diễn ra
          </div>
        </div>
        <div className="kpi card">
          <div className="l">Buổi học tháng này</div>
          <div className="v num">{monthRows.length}</div>
          <div className="s">{monthRows.filter((s) => s.status === "da-day").length} buổi đã dạy</div>
        </div>
        <div className="kpi card">
          <div className="l">Sắp khai giảng</div>
          <div className="v num">{groups.sap.length}</div>
          <div className="s truncate">{groups.sap[0] ? `${groups.sap[0].next ? dayLabel(vnDate(groups.sap[0].next.starts_at)) : "Chưa xếp lịch"} · ${groups.sap[0].c.title}` : "Chưa có khoá mới"}</div>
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
            <input name="q" defaultValue={sp.q ?? ""} className="input !h-10" placeholder="Tìm theo tên khoá, sân, coach…" aria-label="Tìm buổi dạy" />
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
                [null, "Tất cả khoá", groups.dang.length + groups.sap.length + groups.xong.length],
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
              ["sap", "Sắp diễn ra", "bg-[var(--color-warn)]"],
              ["xong", "Đã xong", "bg-[var(--color-faint)]"],
            ] as const
          )
            .filter(([k]) => !tt || tt === k)
            .map(([k, label, dot]) => (
              <details key={k} open={k !== "xong" || tt === "xong"} className="group">
                <summary className="mb-3 flex cursor-pointer list-none items-center gap-2 font-semibold">
                  <Icon name="chevron" size={14} className="transition-transform group-open:rotate-90" />
                  <i className={`size-2.5 rounded-full ${dot}`} />
                  {label} ({groups[k].length} khoá)
                </summary>
                {groups[k].length === 0 ? <p className="sub pl-6">Không có khoá học nào.</p> : <div className="grid gap-3 lg:grid-cols-2">{groups[k].map(courseCard)}</div>}
              </details>
            ))}
          {!tt && trials.length > 0 && (
            <details open className="group">
              <summary className="mb-3 flex cursor-pointer list-none items-center gap-2 font-semibold">
                <Icon name="chevron" size={14} className="transition-transform group-open:rotate-90" />
                <i className="size-2.5 rounded-full bg-[#b6f03b]" />
                Buổi học thử · 14 ngày tới ({trials.length})
              </summary>
              <div className="grid gap-3 lg:grid-cols-2">{trials.map(card)}</div>
            </details>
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
              // Chỉ hiện buổi của tháng đang xem; ô ngày tháng khác để trống.
              const rows = d.slice(0, 7) === month ? shown.filter((s) => vnDate(s.starts_at) === d && s.status !== "huy") : [];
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

    </>
  );
}
