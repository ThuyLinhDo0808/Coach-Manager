import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { CoachHome } from "./coach-home";
import { Avatar } from "@/components/avatar";
import { Icon, Tile } from "@/components/icon";
import { markBirthdayGift } from "@/app/quan-ly/_actions/teaching";
import { getLeads } from "@/lib/admin-data";
import { can } from "@/lib/auth";
import { seesOnlyOwnTeaching, type Perm } from "@/lib/permissions";
import { getTodo } from "@/lib/todo";
import { requireSession } from "@/lib/auth";
import { countByStatus, isOverdue, OPEN_STATUSES } from "@/lib/leads";
import { LEAD_STATUSES } from "@/lib/types";
import { monthRange, totals, trieu } from "@/lib/money";
import { moneyDb } from "@/lib/money-data";
import { teachingFor } from "@/lib/teaching-data";
import { addDays, dayLabel, daysToBirthday, dmy, nowMs, vnDate, vnIso, vnTime } from "@/lib/time";

export const metadata = { title: "Tổng quan" };

/** Nút vuông mũi tên ↗ ở góc thẻ (mẫu Arpeo). */
function Arrow({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="sq" title={label} aria-label={label}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M7 17 17 7M8 7h9v9" />
      </svg>
    </Link>
  );
}

/** Lời chào theo giờ Việt Nam. */
function greeting(): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()));
  return h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
}

export default async function TongQuanPage() {
  const session = await requireSession();
  // Khu Coach có trang chủ riêng theo mẫu Tutelo.
  if (session.zone === "coach") return <CoachHome session={session} />;
  const Z = session.base;
  const t = await teachingFor(session);
  const today = vnDate();
  const [leads, students, classes, venues, enrollments, recent, attendance] = await Promise.all([
    can(session, "tuyen-sinh") ? getLeads(session.coach.id) : Promise.resolve([]), t.students(), t.classes(), t.venues(), t.enrollments(),
    t.sessionsBetween(vnIso(addDays(today, -56), "00:00"), vnIso(addDays(today, 8), "00:00")),
    t.attendanceAll(),
  ]);
  const money = await moneyDb(session.coach.id);
  const openOffers = can(session, "tuyen-sinh") ? await money.offersOpen() : [];
  const monthSum = can(session, "tai-chinh") ? totals(await money.ledgerBetween(monthRange(today.slice(0, 7)).from, monthRange(today.slice(0, 7)).to)) : null;
  const counts = countByStatus(leads);
  const overdue = leads.filter((l) => isOverdue(l));
  const monthStart = today.slice(0, 8) + "01";
  const closedThisMonth = leads.filter((l) => l.status === "da-chot" && vnDate(l.updated_at) >= monthStart).length;
  const open = OPEN_STATUSES.reduce((n, s) => n + counts[s], 0);

  // Coach / trợ giảng chỉ thấy buổi mình dạy hoặc được phân (database đã lọc; lọc lại cho chắc).
  const mine = (s: (typeof recent)[number]) => !seesOnlyOwnTeaching(session.roles) || [s.teacher_id, s.assistant_id].includes(session.userId);
  const todays = recent.filter((s) => vnDate(s.starts_at) === today && s.status !== "huy" && mine(s));
  // Hôm nay trống thì gợi ý vài buổi trong 7 ngày tới.
  const soon = todays.length ? [] : recent.filter((s) => vnDate(s.starts_at) > today && s.status !== "huy" && mine(s)).slice(0, 3);
  const className = (id: string | null) => classes.find((c) => c.id === id)?.title;
  const venueName = (id: string | null) => venues.find((v) => v.id === id)?.name;
  const enrolledIn = (classId: string | null) => enrollments.filter((e) => e.class_id === classId && e.status === "dang-hoc").length;
  const todayStudents = todays.reduce((n, s) => n + (s.class_id ? enrolledIn(s.class_id) : 1), 0);
  const active = students.filter((s) => s.status === "dang-hoc");
  const newThisMonth = active.filter((s) => vnDate(s.created_at) >= monthStart).length;

  // Việc tồn: dùng chung với trang Cần xử lý, chỉ hiện nhóm còn việc.
  const todo = (await getTodo(session)).filter((g) => g.items.length);
  const may = (p: Perm) => can(session, p);

  const year = Number(today.slice(0, 4));
  const birthdays = students
    .filter((s) => s.birth_date && s.status !== "da-nghi")
    .map((s) => ({ s, days: daysToBirthday(s.birth_date!, today) }))
    .filter((x) => x.days <= 7)
    .sort((a, b) => a.days - b.days);

  const todoCount = todo.reduce((n, g) => n + g.items.length, 0);
  const summary = [
    todays.length ? `${todays.length} buổi học hôm nay` : "Hôm nay không có buổi học",
    may("tuyen-sinh") && counts.moi ? `${counts.moi} nhu cầu mới chờ gọi` : null,
    todoCount ? `${todoCount} việc cần xử lý` : null,
  ].filter(Boolean).join(", ") + ".";
  const lichHref = may("lich-trung-tam") ? `${Z}/lich-day` : `${Z}/lich-day/cua-toi`;
  const now = nowMs();
  // Tuần này (thứ 2 → CN) và 8 tuần gần nhất.
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const monday = addDays(today, -dow);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const live = recent.filter((s) => s.status !== "huy" && mine(s));
  const perDay = (d: string) => live.filter((s) => vnDate(s.starts_at) === d).length;
  const weekCount = week.reduce((n, d) => n + perDay(d), 0);
  const weeks = Array.from({ length: 8 }, (_, i) => {
    const from = addDays(monday, (i - 7) * 7);
    const to = addDays(from, 7);
    const rows = recent.filter((s) => mine(s) && vnDate(s.starts_at) >= from && vnDate(s.starts_at) < to);
    return {
      from,
      taught: rows.filter((s) => s.status === "da-day" && s.kind !== "hoc-thu").length,
      planned: rows.filter((s) => s.status !== "da-day" && s.status !== "huy" && s.kind !== "hoc-thu").length,
      trial: rows.filter((s) => s.kind === "hoc-thu" && s.status !== "huy").length,
      cancelled: rows.filter((s) => s.status === "huy").length,
    };
  });
  const maxWeek = Math.max(1, ...weeks.map((w) => w.taught + w.planned + w.trial + w.cancelled));
  const sum = (k: "taught" | "planned" | "trial" | "cancelled") => weeks.reduce((n, w) => n + w[k], 0);
  const allWeeks = Math.max(1, sum("taught") + sum("planned") + sum("trial") + sum("cancelled"));
  // Điểm danh tuần này.
  const weekIds = new Map(recent.filter((s) => vnDate(s.starts_at) >= monday && vnDate(s.starts_at) < addDays(monday, 7)).map((s) => [s.id, vnDate(s.starts_at)]));
  const weekAtt = attendance.filter((a) => weekIds.has(a.session_id));
  const present = weekAtt.filter((a) => a.status === "co-mat").length;
  const marked = weekAtt.filter((a) => a.status === "co-mat" || a.status === "vang").length;
  const rate = marked ? Math.round((present / marked) * 100) : 0;
  const presentByDay = week.map((d) => weekAtt.filter((a) => a.status === "co-mat" && weekIds.get(a.session_id) === d).length);
  const maxDay = Math.max(1, ...presentByDay);
  // Sân lúc này.
  const courts = venues.map((v) => {
    const at = live.filter((s) => s.venue_id === v.id && vnDate(s.starts_at) === today);
    const cur = at.find((s) => new Date(s.starts_at).getTime() <= now && new Date(s.ends_at).getTime() >= now);
    const nextAt = at.find((s) => new Date(s.starts_at).getTime() > now);
    return { v, cur, nextAt };
  });
  const listed = todays.length ? todays : soon;
  const next = live.find((s) => new Date(s.starts_at).getTime() > now);
  const minsToNext = next ? Math.round((new Date(next.starts_at).getTime() - now) / 60000) : null;
  const latest = [...leads].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 6);
  const leadLabel = (st: string) => LEAD_STATUSES.find((x) => x.value === st)?.label ?? st;
  const sessionTitle = (s: (typeof recent)[number]) => (s.kind === "hoc-thu" ? `Học thử · ${s.title ?? ""}` : `${className(s.class_id) ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}` : ""}`);
  const ago = (iso: string) => {
    const m = Math.round((now - new Date(iso).getTime()) / 60000);
    return m < 60 ? `${Math.max(m, 1)} phút trước` : m < 1440 ? `${Math.round(m / 60)} giờ trước` : dmy(vnDate(iso));
  };

  return (
    <>
      <PageHead
        icon="home"
        color="blue"
        title={`${greeting()}${session.memberName ? `, ${session.memberName.trim().split(/\s+/).pop()}` : ""}`}
        sub={summary}
      >
        {may("tuyen-sinh") && (
          <Link href={`${Z}/nhu-cau?them=1`} className="btn">
            <Icon name="inbox" size={16} /> Thêm nhu cầu
          </Link>
        )}
        {may("hoc-vien-sua") && (
          <Link href={`${Z}/hoc-vien?them=1`} className="btn primary">
            <Icon name="plus" size={16} /> Thêm học viên
          </Link>
        )}
      </PageHead>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        <section className="card !p-0">
          <div className="kstrip">
            {may("tuyen-sinh") && (
              <Link href={`${Z}/nhu-cau`}>
                <span className="l">Nhu cầu mới</span>
                <b className="text-navy">{counts.moi}</b>
                <span className="s">{overdue.length ? `${overdue.length} quá 24 giờ chưa gọi` : `${open} đang mở`}</span>
              </Link>
            )}
            <Link href={lichHref}>
              <span className="l">Buổi hôm nay</span>
              <b>{todays.length}</b>
              <span className="s">{todayStudents ? `${todayStudents} học viên` : "trong lịch"}</span>
            </Link>
            {may("hoc-vien") && (
              <Link href={`${Z}/hoc-vien`}>
                <span className="l">Đang học</span>
                <b>{active.length}</b>
                <span className="s">{newThisMonth ? `+${newThisMonth} trong tháng` : "học viên"}</span>
              </Link>
            )}
            {monthSum ? (
              <Link href={`${Z}/thu-chi`}>
                <span className="l">Thu tháng {Number(today.slice(5, 7))}</span>
                <b>{trieu(monthSum.thu)}</b>
                <span className="s">Còn lại {trieu(monthSum.net)}{openOffers.length ? ` · ${openOffers.length} offer mở` : ""}</span>
              </Link>
            ) : may("tuyen-sinh") ? (
              <Link href={`${Z}/nhu-cau`}>
                <span className="l">Đã chốt tháng này</span>
                <b>{closedThisMonth}</b>
                <span className="s">{open} nhu cầu đang mở</span>
              </Link>
            ) : null}
          </div>
          <div className="p-[22px] pt-5">
            <div className="h2 !mb-1">
              <span>
                Buổi dạy theo tuần
                <span className="sub mt-0.5 block font-normal">8 tuần gần nhất · tuần này tô đậm</span>
              </span>
              <span className="seg">
                <span className="on">8 tuần</span>
              </span>
            </div>
            <div className="bars mt-4" role="img" aria-label="Số buổi dạy mỗi tuần trong 8 tuần gần nhất">
              {weeks.map((w, i) => {
                const total = w.taught + w.planned + w.trial + w.cancelled;
                const seg = (n: number, cls: string) => (n ? <span className={cls} style={{ height: `${(n / maxWeek) * 100}%` }} /> : null);
                return (
                  <div key={w.from} className={`col ${i === 7 ? "now" : ""}`} title={`Tuần ${dmy(w.from)}: ${total} buổi`}>
                    <div className="stack">
                      {seg(w.cancelled, "c")}
                      {seg(w.trial, "t")}
                      {seg(w.planned, "p")}
                      {seg(w.taught, "d")}
                    </div>
                    <span className="x">{i === 7 ? "Tuần này" : dmy(w.from)}</span>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
              {(
                [
                  ["Đã dạy", sum("taught"), "var(--color-navy)"],
                  ["Sắp tới", sum("planned"), "#8ea3c4"],
                  ["Học thử", sum("trial"), "#a3dc2c"],
                  ["Đã huỷ", sum("cancelled"), "var(--color-track)"],
                ] as const
              ).map(([label, n, color]) => (
                <div key={label} className="legend" style={{ borderLeftColor: color }}>
                  <span className="sub">{label}</span>
                  <span className="flex items-baseline justify-between">
                    <b className="num">{n}</b>
                    <span className="sub num">{Math.round((n / allWeeks) * 100)}%</span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="card">
          <div className="h2">
            <span>
              Tháng {Number(today.slice(5, 7))}/{year}
              <span className="sub mt-0.5 block font-normal">{weekCount} buổi trong tuần này</span>
            </span>
            <Arrow href={lichHref} label="Xem lịch" />
          </div>
          <div className="week mb-3">
            {week.map((d) => {
              const n = perDay(d);
              return (
                <Link key={d} href={lichHref} className={d === today ? "on" : ""} title={`${dayLabel(d)} · ${n} buổi`}>
                  {dayLabel(d).split(",")[0].replace("Thứ ", "T").replace("Chủ nhật", "CN")}
                  <b className="num">{d.slice(8)}</b>
                  <i className={n ? "has" : ""} />
                </Link>
              );
            })}
          </div>
          {next && minsToNext != null && minsToNext <= 120 && (
            <Link href={`${Z}/lich-day/${next.id}`} className="soon">
              <span className="pill">{minsToNext < 60 ? `${minsToNext} phút nữa` : `${Math.round(minsToNext / 60)} giờ nữa`}</span>
              <span className="min-w-0 flex-1">
                <b className="block truncate font-medium">{sessionTitle(next)}</b>
                <span className="sub block truncate">{[venueName(next.venue_id), `${next.class_id ? enrolledIn(next.class_id) : 1} học viên`].filter(Boolean).join(" · ")}</span>
              </span>
              <Icon name="right" size={16} />
            </Link>
          )}
          <div className="mt-1 mb-1 text-[13px] font-medium text-muted">{todays.length ? "Hôm nay" : soon.length ? "Hôm nay trống · sắp tới" : "Hôm nay không có buổi nào"}</div>
          {listed.map((s) => {
            const done = s.status === "da-day";
            const isLive = !done && new Date(s.starts_at).getTime() <= now && new Date(s.ends_at).getTime() >= now;
            const n = s.class_id ? enrolledIn(s.class_id) : 1;
            const isToday = vnDate(s.starts_at) === today;
            return (
              <Link key={s.id} href={`${Z}/lich-day/${s.id}${done ? "#nhan-xet" : ""}`} className={`slot ${isLive ? "now" : ""}`}>
                <span className="t">{isToday ? vnTime(s.starts_at) : dmy(vnDate(s.starts_at))}</span>
                <span className="bar" style={{ background: done ? "#c9d1dd" : isLive ? "var(--color-lime2)" : s.kind === "hoc-thu" ? "#a3dc2c" : undefined }} />
                <span className="min-w-0">
                  <b className="block truncate font-medium">{sessionTitle(s)}</b>
                  <span className="sub block truncate">{[isToday ? `${Math.round((new Date(s.ends_at).getTime() - new Date(s.starts_at).getTime()) / 60000)} phút` : vnTime(s.starts_at), venueName(s.venue_id), `${n} học viên`].filter(Boolean).join(" · ")}</span>
                </span>
                <span className={`pill ${done ? "good" : isLive ? "warn" : "n"}`}>{done ? "Đã dạy" : isLive ? "Đang dạy" : isToday ? "Sắp tới" : dayLabel(vnDate(s.starts_at)).split(",")[0]}</span>
              </Link>
            );
          })}
        </section>
      </div>

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-3">
        <section className="card">
          <div className="h2 !mb-3">
            <span>
              Điểm danh tuần này
              <span className="sub mt-0.5 block font-normal">Lượt có mặt ở các buổi trong tuần</span>
            </span>
            {marked > 0 && <span className={`pill ${rate >= 80 ? "good" : "warn"}`}>{rate}% có mặt</span>}
          </div>
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[40px] leading-none font-medium tracking-tight">{present}</div>
              <div className="sub mt-2">lượt có mặt · {marked - present} vắng</div>
            </div>
            <div className="ring" style={{ ["--p" as string]: `${rate}%` }}>
              <b>{rate}%</b>
              <small>{marked} lượt</small>
            </div>
          </div>
          <div className="daybars mt-5">
            {week.map((d, i) => (
              <div key={d} className={d === today ? "now" : ""}>
                <span style={{ height: `${Math.max(presentByDay[i] ? 8 : 4, (presentByDay[i] / maxDay) * 100)}%` }} />
                <small>{dayLabel(d).split(",")[0].replace("Thứ ", "T").replace("Chủ nhật", "CN")}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <div className="h2 !mb-2">
            <span>
              Sân lúc này
              <span className="sub mt-0.5 block font-normal">{vnTime(new Date(now).toISOString())} · sân nào đang có lớp</span>
            </span>
            {may("cai-dat") && <Arrow href={`${Z}/cai-dat/san`} label="Sân dạy" />}
          </div>
          {courts.length === 0 && <p className="sub">Chưa khai báo sân nào.</p>}
          {courts.map(({ v, cur, nextAt }) => (
            <div key={v.id} className="flex items-center gap-3 py-2.5">
              <i className={`size-2.5 flex-none rounded-full ${cur ? "bg-[#2f9e5b] shadow-[0_0_0_4px_rgba(47,158,91,0.15)]" : "bg-[var(--color-track)]"}`} />
              <span className="min-w-0 flex-1">
                <b className="block truncate font-medium">{v.name}</b>
                <span className="sub block truncate">
                  {cur ? `${sessionTitle(cur)} · đến ${vnTime(cur.ends_at)}` : nextAt ? `Trống đến ${vnTime(nextAt.starts_at)}` : "Trống cả ngày"}
                </span>
              </span>
              {cur && <Avatar name={className(cur.class_id) ?? "Lớp"} size={30} soft />}
            </div>
          ))}
        </section>

        <section className="card">
          <div className="h2 !mb-2">
            <span>
              Cần xử lý
              <span className="sub mt-0.5 block font-normal">{todoCount ? `${todoCount} việc cần làm hôm nay` : "Không còn việc tồn"}</span>
            </span>
            {may("can-xu-ly") && <Arrow href={`${Z}/can-xu-ly`} label="Xem hết" />}
          </div>
          {todo.map((g) => (
            <div key={g.key} className="flex items-center gap-3 py-2.5">
              <Tile icon={g.icon} color={g.color} />
              <span className="min-w-0 flex-1">
                <b className="block truncate font-medium">{g.items.length > 1 ? `${g.items.length} · ` : ""}{g.title}</b>
                <span className="sub block truncate">{g.items.slice(0, 2).map((x) => x.title).join(", ")}</span>
              </span>
              <Link href={g.items.length === 1 || !may("can-xu-ly") ? g.items[0].href : `${Z}/can-xu-ly`} className="btn sm">
                Mở
              </Link>
            </div>
          ))}
          {birthdays.map(({ s, days }) => {
            const gifted = s.birthday_gift_year === year;
            return (
              <div key={s.id} className="flex items-center gap-3 py-2.5">
                <Tile icon="gift" color="pink" />
                <Link href={`${Z}/hoc-vien/${s.id}`} className="min-w-0 flex-1">
                  <b className="block truncate font-medium">Sinh nhật {s.full_name}</b>
                  <span className="sub block truncate">{days === 0 ? "Hôm nay" : dmy(addDays(today, days))}</span>
                </Link>
                <form action={markBirthdayGift}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="year" value={year} />
                  {gifted && <input type="hidden" name="undo" value="1" />}
                  <button className="btn sm">{gifted ? "Đã chúc" : "Chúc"}</button>
                </form>
              </div>
            );
          })}
        </section>
      </div>

      {may("tuyen-sinh") && latest.length > 0 && (
        <section className="card mt-5 !p-0">
          <div className="h2 !mb-0 p-[22px]">
            <span>
              Nhu cầu mới nhất
              <span className="sub mt-0.5 block font-normal">Người đăng ký học, mới nhất trước</span>
            </span>
            <Link href={`${Z}/nhu-cau`} className="btn">
              Tất cả nhu cầu <Icon name="right" size={15} />
            </Link>
          </div>
          <table className="tbl hide-m">
            <thead>
              <tr>
                <th className="!pl-[22px]">Người đăng ký</th>
                <th>Quan tâm</th>
                <th>Nguồn</th>
                <th>Trạng thái</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {latest.map((l) => (
                <tr key={l.id}>
                  <td className="!pl-[22px]">
                    <Link href={`${Z}/nhu-cau?id=${l.id}#chi-tiet`} className="flex items-center gap-3">
                      <Avatar name={l.full_name} size={34} soft />
                      <span>
                        <b className="block font-medium">{l.full_name}</b>
                        <span className="sub">{ago(l.created_at)}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="text-muted">{l.interests.join(", ") || "—"}</td>
                  <td className="text-muted">{l.source || (l.origin === "nexuszone" ? "NexusZone Play" : "Form trên web")}</td>
                  <td>
                    <span className={`pill ${l.status === "da-chot" ? "good" : l.status === "moi" ? "warn" : "n"}`}>{leadLabel(l.status)}</span>
                  </td>
                  <td className="!pr-[22px] text-right">
                    <Link href={`${Z}/nhu-cau?id=${l.id}#chi-tiet`} className="btn sm">
                      Mở
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="only-m px-4 pb-3">
            {latest.map((l) => (
              <Link key={l.id} href={`${Z}/nhu-cau?id=${l.id}#chi-tiet`} className="divide-row flex items-center gap-3 py-3 first:border-t-0">
                <Avatar name={l.full_name} size={34} soft />
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-medium">{l.full_name}</b>
                  <span className="sub block truncate">{l.interests.join(", ") || ago(l.created_at)}</span>
                </span>
                <span className={`pill ${l.status === "da-chot" ? "good" : l.status === "moi" ? "warn" : "n"}`}>{leadLabel(l.status)}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
