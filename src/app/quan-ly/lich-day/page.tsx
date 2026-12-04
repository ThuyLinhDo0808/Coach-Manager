import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { CoachTimeline, type TimelineRow } from "@/components/coach-timeline";
import { DateJump } from "@/components/date-jump";
import { Icon } from "@/components/icon";
import { SessionCard, sessionState } from "@/components/session-card";
import { can, requirePerm } from "@/lib/auth";
import { lockedSpans, spanOf } from "@/lib/coach-hours";
import { getCoachHours, schedulesOf } from "@/lib/coach-hours-data";
import { CLASS_KINDS, formatLabel, type SessionRow } from "@/lib/teaching";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import { addDays, dayLabel, isDate, nowMs, vnDate, vnIso, vnTime, WEEKDAY_SHORT, weekdayOf } from "@/lib/time";

export const metadata = { title: "Lịch dạy" };

/**
 * Lịch dạy (khu Quản lý, 04/12/2026 — chủ sản phẩm chọn theo màn "Đặt lịch theo sân"): mặc định là lưới **coach × giờ** của một ngày
 * (tháng / năm, dải 7 ngày chuyển qua lại, mỗi dòng một coach, ô 30 phút, vạch giờ hiện tại): đỏ = khoá đang dạy, xám = coach khoá lịch
 * (ngoài khung giờ dạy coach khai báo hoặc khoá theo ngày), trắng = trống. Tab **Danh sách khoá** giữ danh sách khoá học như trước.
 */
export default async function LichDayPage({
  searchParams,
}: {
  searchParams: Promise<{ xem?: string; d?: string; tu?: string; coach?: string; san?: string; tt?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const session = await requirePerm("lich-trung-tam");
  const Z = session.base;
  const t = await teachingFor(session);
  const today = vnDate();
  const now = nowMs();
  const view: "lich" | "ds" = sp.xem === "ds" ? "ds" : "lich";
  const [classes, members] = await Promise.all([t.classes(), t.members()]);
  const people = peopleOf(members);
  const coaches = withRole(people, "coach", "chu");
  const classOf = (id: string | null) => classes.find((c) => c.id === id);
  const teacherOf = (s: SessionRow) => s.teacher_id ?? classOf(s.class_id)?.main_coach_id ?? null;
  const personName = (id: string | null) => people.find((p) => p.id === id)?.name ?? null;
  const titleOf = (s: SessionRow) =>
    s.kind === "hoc-thu" ? `Học thử${s.title ? ` · ${s.title}` : ""}` : `${classOf(s.class_id)?.title ?? s.title ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}` : ""}`;
  const tabs = (
    <nav className="seg" aria-label="Kiểu xem">
      <Link href={`${Z}/lich-day`} className={view === "lich" ? "on" : ""} aria-current={view === "lich" ? "page" : undefined}>
        Lịch coach
      </Link>
      <Link href={`${Z}/lich-day?xem=ds`} className={view === "ds" ? "on" : ""} aria-current={view === "ds" ? "page" : undefined}>
        Danh sách khoá
      </Link>
    </nav>
  );
  const head = (
    <PageHead icon="cal" color="cyan" title="Lịch dạy" sub={view === "lich" ? "Lịch từng coach theo giờ — đỏ: đang dạy · xám: khoá lịch · trắng: trống" : "Các khoá học của trung tâm"}>
      <Link href={`${Z}/lich-day/khung-gio`} className="btn">
        <Icon name="clock" /> Khung giờ dạy
      </Link>
      {can(session, "lop-sua") && (
        // trên máy tính nút này có sẵn ở thanh trên cùng; điện thoại không có thanh đó
        <Link href={`${Z}/lich-day/tao`} className="btn primary only-m">
          <Icon name="plus" /> Tạo khoá học
        </Link>
      )}
    </PageHead>
  );

  // ---------------------------------------------------------------- lưới coach × giờ
  if (view === "lich") {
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
        <div className="mb-3">{tabs}</div>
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

  // ---------------------------------------------------------------- danh sách khoá
  const [sessionsAll, venues, enrollments] = await Promise.all([
    t.sessionsBetween(vnIso(addDays(today, -7), "00:00"), vnIso(addDays(today, 32), "00:00")),
    t.venues(),
    t.enrollments(),
  ]);
  const venueName = (id: string | null) => venues.find((v) => v.id === id)?.name ?? null;
  const enrolledIn = (classId: string | null) => enrollments.filter((e) => e.class_id === classId && e.status === "dang-hoc").length;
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
    for (const [k, v] of Object.entries({ xem: "ds", coach: sp.coach, san: sp.san, tt: sp.tt, q: sp.q, ...patch })) if (v) p.set(k, v);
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

  return (
    <>
      {head}
      <div className="card mb-4 !p-3">
        <div className="flex flex-wrap items-center gap-2">
          {tabs}
          <form className="flex min-w-[200px] flex-1 items-center gap-2" role="search">
            <input type="hidden" name="xem" value="ds" />
            {sp.coach && <input type="hidden" name="coach" value={sp.coach} />}
            {sp.tt && <input type="hidden" name="tt" value={sp.tt} />}
            <input name="q" defaultValue={sp.q ?? ""} className="input !h-10" placeholder="Tìm theo tên khoá, sân, coach…" aria-label="Tìm buổi dạy" />
          </form>
          {coaches.length > 1 && (
            <form>
              <input type="hidden" name="xem" value="ds" />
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
        {(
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

      {(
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

    </>
  );
}
