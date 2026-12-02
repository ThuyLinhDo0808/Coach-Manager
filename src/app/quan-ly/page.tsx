import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { CoachHome } from "./coach-home";
import { Avatar } from "@/components/avatar";
import { Icon, Tile } from "@/components/icon";
import { markBirthdayGift } from "@/app/quan-ly/_actions/teaching";
import { getLeads } from "@/lib/admin-data";
import { can, requireSession } from "@/lib/auth";
import type { Perm } from "@/lib/permissions";
import { getTodo } from "@/lib/todo";
import { formatVnd } from "@/lib/format";
import { LEAD_STATUSES } from "@/lib/types";
import { monthRange, totals } from "@/lib/money";
import { moneyDb } from "@/lib/money-data";
import { payoutDb } from "@/lib/split-data";
import { getCourseOptions } from "@/lib/settings-data";
import { serverClient } from "@/lib/supabase/server";
import { CLASS_KINDS } from "@/lib/teaching";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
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

/** Một dòng "nổi bật": nhãn, tên, số liệu. */
function Stat({ label, name, value, tone }: { label: string; name: string | null; value: string; tone?: "good" | "warn" }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="sub block">{label}</span>
        <b className="block truncate font-medium">{name ?? "—"}</b>
      </span>
      {name && <span className={`pill ${tone ?? "n"}`}>{value}</span>}
    </div>
  );
}

export default async function TongQuanPage() {
  const session = await requireSession();
  // Khu Coach có trang chủ riêng theo mẫu Tutelo.
  if (session.zone === "coach") return <CoachHome session={session} />;
  const Z = session.base;
  const may = (p: Perm) => can(session, p);
  const t = await teachingFor(session);
  const db = await serverClient();
  const today = vnDate();
  const month = today.slice(0, 7);
  const { from: monthStart, to: monthEnd } = monthRange(month);
  const [leads, students, classes, venues, enrollments, sessions, members, courses] = await Promise.all([
    may("tuyen-sinh") ? getLeads(session.coach.id) : Promise.resolve([]),
    t.students(),
    t.classes(),
    t.venues(),
    t.enrollments(),
    t.sessionsBetween(vnIso(monthStart, "00:00"), vnIso(addDays(today, 15), "00:00")),
    t.members(),
    getCourseOptions(session.coach.id),
  ]);
  // Cột mới (20261214000000_coach_ratings.sql): chưa chạy migration thì bỏ qua.
  const [ratingsRes, birthRes] = await Promise.all([
    db.from("coach_ratings").select("staff_user_id, stars").eq("coach_id", session.coach.id).gte("created_at", vnIso(monthStart, "00:00")).lt("created_at", vnIso(monthEnd, "00:00")),
    db.from("coach_members").select("user_id, display_name, birth_date").eq("coach_id", session.coach.id),
  ]);
  const ratings = (ratingsRes.error ? [] : ratingsRes.data) as { staff_user_id: string | null; stars: number }[];
  const staffBirth = (birthRes.error ? [] : birthRes.data) as { user_id: string; display_name: string | null; birth_date: string | null }[];

  const people = peopleOf(members);
  const personName = (id: string | null | undefined) => people.find((p) => p.id === id)?.name ?? null;
  const classOf = (id: string | null) => classes.find((c) => c.id === id);
  const venueName = (id: string | null) => venues.find((v) => v.id === id)?.name;
  const enrolledIn = (classId: string | null) => enrollments.filter((e) => e.class_id === classId && e.status === "dang-hoc").length;
  const teacherOf = (s: (typeof sessions)[number]) => s.teacher_id ?? classOf(s.class_id)?.main_coach_id ?? null;
  const now = nowMs();

  // ---- Lịch dạy sắp tới (đang diễn ra + 14 ngày tới)
  const upcoming = sessions
    .filter((s) => s.status !== "huy" && new Date(s.ends_at).getTime() >= now)
    .sort((a, b) => (a.starts_at < b.starts_at ? -1 : 1))
    .slice(0, 6);
  const stateOf = (s: (typeof sessions)[number]) => {
    const live = new Date(s.starts_at).getTime() <= now;
    const c = classOf(s.class_id);
    if (live) return { label: "Đang diễn ra", cls: "is-live" };
    if (c?.is_recruiting) return { label: "Đang nhận đăng ký", cls: "is-open" };
    return { label: vnDate(s.starts_at) === today ? "Sắp diễn ra hôm nay" : "Sắp diễn ra", cls: "is-soon" };
  };
  const formatOf = (s: (typeof sessions)[number]) =>
    s.kind === "hoc-thu" ? "Học thử" : s.kind === "bu" ? "Học bù" : (CLASS_KINDS.find((k) => k.value === classOf(s.class_id)?.kind)?.label ?? "Buổi học");
  const titleOf = (s: (typeof sessions)[number]) =>
    s.kind === "hoc-thu" ? `Học thử${s.title ? ` · ${s.title}` : ""}` : `${classOf(s.class_id)?.title ?? s.title ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}` : ""}`;

  // ---- Tài chính tháng này
  const money = may("tai-chinh") ? await moneyDb(session.coach.id) : null;
  const monthSum = money ? totals(await money.ledgerBetween(monthStart, monthEnd)) : null;
  const fundTotal = may("quy-xem") ? (await (await payoutDb(session.coach.id)).fundBalances()).reduce((n, f) => n + f.so_du, 0) : null;

  // ---- Nổi bật tháng này
  const monthSessions = sessions.filter((s) => s.status !== "huy" && s.kind !== "hoc-thu" && vnDate(s.starts_at) >= monthStart && vnDate(s.starts_at) < monthEnd);
  const coachIds = withRole(people, "coach").map((p) => p.id);
  const teachCount = coachIds.map((id) => ({ id, n: monthSessions.filter((s) => teacherOf(s) === id).length })).sort((a, b) => b.n - a.n);
  const mostTeach = teachCount[0] && teachCount[0].n > 0 ? teachCount[0] : null;
  const leastTeach = mostTeach && teachCount.length > 1 ? teachCount[teachCount.length - 1] : null;
  const monthEnroll = enrollments.filter((e) => e.created_at && vnDate(e.created_at) >= monthStart && vnDate(e.created_at) < monthEnd);
  const courseCount = courses
    .map((c) => ({ c, n: monthEnroll.filter((e) => classOf(e.class_id)?.course_id === c.id).length }))
    .sort((a, b) => b.n - a.n);
  const mostCourse = courseCount[0] && courseCount[0].n > 0 ? courseCount[0] : null;
  const leastCourse = mostCourse && courseCount.length > 1 ? courseCount[courseCount.length - 1] : null;
  const starBy = new Map<string, { sum: number; n: number }>();
  for (const r of ratings) {
    if (!r.staff_user_id) continue;
    const x = starBy.get(r.staff_user_id) ?? { sum: 0, n: 0 };
    starBy.set(r.staff_user_id, { sum: x.sum + r.stars, n: x.n + 1 });
  }
  const favorite = [...starBy.entries()].map(([id, x]) => ({ id, avg: x.sum / x.n, n: x.n })).sort((a, b) => b.avg - a.avg || b.n - a.n)[0] ?? null;

  // ---- Sinh nhật 30 ngày tới (học viên + đội ngũ)
  const year = Number(today.slice(0, 4));
  const birthdays = [
    ...students
      .filter((s) => s.birth_date && s.status !== "da-nghi")
      .map((s) => ({ key: `s-${s.id}`, name: s.full_name, who: "Học viên", days: daysToBirthday(s.birth_date!, today), student: s })),
    ...staffBirth
      .filter((m) => m.birth_date)
      .map((m) => ({ key: `m-${m.user_id}`, name: m.display_name ?? personName(m.user_id) ?? "Thành viên", who: "Đội ngũ", days: daysToBirthday(m.birth_date!, today), student: null })),
  ]
    .filter((x) => x.days <= 30)
    .sort((a, b) => a.days - b.days)
    .slice(0, 8);

  // ---- Việc cần xử lý, nhu cầu mới nhất
  const todo = (await getTodo(session)).filter((g) => g.items.length);
  const todoCount = todo.reduce((n, g) => n + g.items.length, 0);
  const latest = [...leads].sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 6);
  const leadLabel = (st: string) => LEAD_STATUSES.find((x) => x.value === st)?.label ?? st;
  const ago = (iso: string) => {
    const m = Math.round((now - new Date(iso).getTime()) / 60000);
    return m < 60 ? `${Math.max(m, 1)} phút trước` : m < 1440 ? `${Math.round(m / 60)} giờ trước` : dmy(vnDate(iso));
  };
  const todays = sessions.filter((s) => vnDate(s.starts_at) === today && s.status !== "huy");
  const newLeads = leads.filter((l) => l.status === "moi").length;
  const summary = [
    todays.length ? `${todays.length} buổi học hôm nay` : "Hôm nay không có buổi học",
    may("tuyen-sinh") && newLeads ? `${newLeads} nhu cầu mới chờ gọi` : null,
    todoCount ? `${todoCount} việc cần xử lý` : null,
  ].filter(Boolean).join(", ") + ".";
  const lichHref = may("lich-trung-tam") ? `${Z}/lich-day` : `${Z}/lich-day/cua-toi`;
  const mm = Number(today.slice(5, 7));

  return (
    <>
      <PageHead icon="home" color="blue" title={`${greeting()}${session.memberName ? `, ${session.memberName.trim().split(/\s+/).pop()}` : ""}`} sub={summary}>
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

      {/* Lịch dạy sắp tới (dạng thẻ sự kiện như NexusZone Play) */}
      <section className="card">
        <div className="h2">
          <span>
            Lịch dạy sắp tới
            <span className="sub mt-0.5 block font-normal">Đang diễn ra và 14 ngày tới</span>
          </span>
          <Link href={lichHref} className="btn sm">
            Lịch dạy <Icon name="right" size={14} />
          </Link>
        </div>
        {upcoming.length === 0 && <p className="sub">Chưa có buổi nào trong 14 ngày tới.</p>}
        <div className="grid gap-3 lg:grid-cols-2">
          {upcoming.map((s) => {
            const st = stateOf(s);
            const c = classOf(s.class_id);
            const n = s.class_id ? enrolledIn(s.class_id) : 1;
            const max = c?.max_students ?? null;
            const d = vnDate(s.starts_at);
            return (
              <Link key={s.id} href={`${Z}/lich-day/${s.id}`} className={`evt ${st.cls}`}>
                <span className="day">
                  <small>{dayLabel(d).split(",")[0]}</small>
                  <b className="num">{Number(d.slice(8, 10))}</b>
                  <small>
                    {d.slice(5, 7)}/{d.slice(0, 4)}
                  </small>
                </span>
                <span className="body">
                  <span className="flex items-start justify-between gap-2">
                    <b className="min-w-0 truncate text-[15px] font-semibold">{titleOf(s)}</b>
                    <span className="pill n flex-none">{formatOf(s)}</span>
                  </span>
                  <span className={`state ${st.cls}`}>{st.label}</span>
                  <span className="block truncate text-[13.5px]">
                    {vnTime(s.starts_at)}–{vnTime(s.ends_at)}
                    {venueName(s.venue_id) ? ` · ${venueName(s.venue_id)}` : ""}
                  </span>
                  <span className="sub block truncate">HLV phụ trách: {personName(teacherOf(s)) ?? "chưa phân"}</span>
                  {s.kind !== "hoc-thu" && (
                    <span className="meter" aria-label={`${n}${max ? `/${max}` : ""} học viên`}>
                      <span className="bar">
                        <i style={{ width: `${max ? Math.min(100, (n / max) * 100) : n ? 100 : 0}%` }} />
                      </span>
                      <small className="num">
                        {n}
                        {max ? `/${max}` : ""} học viên
                      </small>
                    </span>
                  )}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Tài chính tháng này */}
      {monthSum && (
        <section className="mt-5">
          <div className="h2">
            <span>Tài chính tháng {mm}</span>
            <Link href={`${Z}/thu-chi`} className="btn sm">
              Sổ thu chi <Icon name="right" size={14} />
            </Link>
          </div>
          <div className="card !p-0">
            <div className="kstrip !border-b-0">
              <Link href={`${Z}/thu-chi`}>
                <span className="l">Thu tháng này</span>
                <b className="num">{formatVnd(monthSum.thu)}</b>
              </Link>
              <Link href={`${Z}/thu-chi`}>
                <span className="l">Chi tháng này</span>
                <b className="num">{formatVnd(monthSum.chi)}</b>
              </Link>
              <Link href={may("quy-xem") ? `${Z}/tai-chinh/quy` : `${Z}/thu-chi`}>
                <span className="l">{fundTotal != null ? "Số dư quỹ" : "Còn lại tháng này"}</span>
                <b className={`num ${(fundTotal ?? monthSum.net) < 0 ? "text-bad" : ""}`}>{formatVnd(fundTotal ?? monthSum.net)}</b>
              </Link>
            </div>
          </div>
        </section>
      )}

      <div className="mt-5 grid items-start gap-5 lg:grid-cols-3">
        {/* Nổi bật tháng này */}
        <section className="card">
          <div className="h2 !mb-1">
            <span>
              Nổi bật tháng {mm}
              <span className="sub mt-0.5 block font-normal">Theo buổi dạy, đăng ký và sao học viên chấm</span>
            </span>
          </div>
          <Stat label="HLV dạy nhiều nhất" name={personName(mostTeach?.id)} value={`${mostTeach?.n ?? 0} buổi`} tone="good" />
          <Stat label="HLV dạy ít nhất" name={leastTeach && leastTeach.id !== mostTeach?.id ? personName(leastTeach.id) : null} value={`${leastTeach?.n ?? 0} buổi`} tone="warn" />
          <div className="divide-row my-1" />
          <Stat label="Khoá được đăng ký nhiều nhất" name={mostCourse?.c.title ?? null} value={`${mostCourse?.n ?? 0} lượt`} tone="good" />
          <Stat label="Khoá được đăng ký ít nhất" name={leastCourse && leastCourse.c.id !== mostCourse?.c.id ? leastCourse.c.title : null} value={`${leastCourse?.n ?? 0} lượt`} tone="warn" />
          <div className="divide-row my-1" />
          <Stat label="HLV được yêu thích nhất" name={favorite ? personName(favorite.id) : null} value={favorite ? `★ ${favorite.avg.toFixed(1)} · ${favorite.n} lượt` : ""} tone="good" />
          {!favorite && <p className="sub">Chưa có học viên chấm sao tháng này (học viên chấm ở Lịch học › Lịch sử).</p>}
        </section>

        {/* Việc cần xử lý */}
        <section className="card">
          <div className="h2 !mb-2">
            <span>
              Việc cần xử lý
              <span className="sub mt-0.5 block font-normal">{todoCount ? `${todoCount} việc cần làm` : "Không còn việc tồn"}</span>
            </span>
            {may("can-xu-ly") && <Arrow href={`${Z}/can-xu-ly`} label="Xem hết" />}
          </div>
          {todo.map((g) => (
            <div key={g.key} className="flex items-center gap-3 py-2.5">
              <Tile icon={g.icon} color={g.color} />
              <span className="min-w-0 flex-1">
                <b className="block truncate font-medium">
                  {g.items.length > 1 ? `${g.items.length} · ` : ""}
                  {g.title}
                </b>
                <span className="sub block truncate">{g.items.slice(0, 2).map((x) => x.title).join(", ")}</span>
              </span>
              <Link href={g.items.length === 1 || !may("can-xu-ly") ? g.items[0].href : `${Z}/can-xu-ly`} className="btn sm">
                Mở
              </Link>
            </div>
          ))}
        </section>

        {/* Sinh nhật */}
        <section className="card">
          <div className="h2 !mb-2">
            <span>
              Sinh nhật
              <span className="sub mt-0.5 block font-normal">Học viên và đội ngũ · 30 ngày tới</span>
            </span>
          </div>
          {birthdays.length === 0 && <p className="sub">Không có sinh nhật nào trong 30 ngày tới.</p>}
          {birthdays.map((b) => {
            const gifted = b.student?.birthday_gift_year === year;
            return (
              <div key={b.key} className="flex items-center gap-3 py-2.5">
                <Avatar name={b.name} size={36} soft />
                <span className="min-w-0 flex-1">
                  {b.student ? (
                    <Link href={`${Z}/hoc-vien/${b.student.id}`} className="block truncate font-medium">
                      {b.name}
                    </Link>
                  ) : (
                    <b className="block truncate font-medium">{b.name}</b>
                  )}
                  <span className="sub block truncate">
                    {b.who} · {b.days === 0 ? "Hôm nay" : b.days === 1 ? "Ngày mai" : dmy(addDays(today, b.days))}
                  </span>
                </span>
                {b.student ? (
                  <form action={markBirthdayGift}>
                    <input type="hidden" name="id" value={b.student.id} />
                    <input type="hidden" name="year" value={year} />
                    {gifted && <input type="hidden" name="undo" value="1" />}
                    <button className="btn sm">{gifted ? "Đã chúc" : "Chúc"}</button>
                  </form>
                ) : (
                  b.days === 0 && <span className="pill good">Hôm nay</span>
                )}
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
