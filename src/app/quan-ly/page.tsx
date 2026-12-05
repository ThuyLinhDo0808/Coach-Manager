import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { canOpen } from "@/lib/access";
import { SessionCard, sessionState } from "@/components/session-card";
import { RankCards } from "@/components/rank-cards";
import { monthRankings } from "@/lib/rankings";
import { CoachHome } from "./coach-home";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { TodoButton, TodoPopup } from "@/components/todo-board";
import { markBirthdayGift } from "@/app/quan-ly/_actions/teaching";
import { getAdminCourses, getLeads } from "@/lib/admin-data";
import { getStaffThreads } from "@/lib/chat-data";
import { can, requireSession } from "@/lib/auth";
import type { Perm } from "@/lib/permissions";
import { getTodo } from "@/lib/todo";
import { formatVnd } from "@/lib/format";
import { LEAD_STATUSES } from "@/lib/types";
import { ageText, isOverdue, OPEN_STATUSES } from "@/lib/leads";
import { monthRange, totals } from "@/lib/money";
import { moneyDb } from "@/lib/money-data";
import { payoutDb } from "@/lib/split-data";
import { serverClient } from "@/lib/supabase/server";
import { CLASS_KINDS, formatLabel } from "@/lib/teaching";
import { peopleOf, teachingFor } from "@/lib/teaching-data";
import { addDays, daysToBirthday, dmy, nowMs, vnDate, vnIso } from "@/lib/time";
import { SHOW_PERSONAL } from "@/lib/privacy";

export const metadata = { title: "Tổng quan" };

/** Lời chào theo giờ Việt Nam. */
function greeting(): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hour12: false, timeZone: "Asia/Ho_Chi_Minh" }).format(new Date()));
  return h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
}


export default async function TongQuanPage({ searchParams }: { searchParams: Promise<{ viec?: string }> }) {
  const sp = await searchParams;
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
  const [leads, students, classes, venues, enrollments, sessions, members] = await Promise.all([
    may("tuyen-sinh") ? getLeads(session.coach.id) : Promise.resolve([]),
    t.students(),
    t.classes(),
    t.venues(),
    t.enrollments(),
    t.sessionsBetween(vnIso(monthStart, "00:00"), vnIso(addDays(today, 15), "00:00")),
    t.members(),
  ]);
  // Cột mới (20261214000000_coach_ratings.sql): chưa chạy migration thì bỏ qua.
  const [birthRes] = await Promise.all([
    db.from("coach_members").select("user_id, display_name, birth_date").eq("coach_id", session.coach.id),
  ]);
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
  const formatOf = (s: (typeof sessions)[number]) =>
    s.kind === "hoc-thu" ? "Học thử" : s.kind === "bu" ? "Học bù" : (formatLabel(classOf(s.class_id)?.format) ?? CLASS_KINDS.find((k) => k.value === classOf(s.class_id)?.kind)?.label ?? "Buổi học");
  const titleOf = (s: (typeof sessions)[number]) =>
    s.kind === "hoc-thu" ? `Học thử${s.title ? ` · ${s.title}` : ""}` : `${classOf(s.class_id)?.title ?? s.title ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}` : ""}`;

  // ---- Tài chính tháng này
  const money = may("tai-chinh") ? await moneyDb(session.coach.id) : null;
  const monthSum = money ? totals(await money.ledgerBetween(monthStart, monthEnd)) : null;
  const fundTotal = may("quy-xem") ? (await (await payoutDb(session.coach.id)).fundBalances()).reduce((n, f) => n + f.so_du, 0) : null;

  // ---- Nổi bật tháng này (xếp hạng dùng chung với Thống kê › Bảng xếp hạng)
  const ranks = await monthRankings(session, month);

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
  const todo = (await getTodo(session)).map((g) => ({ ...g, items: g.items.filter((it) => canOpen(session, it.href)) })).filter((g) => g.items.length);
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
  const lichHref = `${Z}/lich-day`;
  // Lịch dạy chỉ hiện cho người xem được lịch (sale không có: khối này luôn trống và dẫn tới trang họ không vào được).
  const showSchedule = may("lich-trung-tam") || may("lich-cua-toi");

  // ---- Việc tuyển sinh của tôi (sale, 05/12/2026): chỉ nhu cầu giao cho mình hoặc chưa giao ai.
  // 4 ô: mới chờ gọi (kèm số quá 24 giờ), nhắc hôm nay, chờ đóng tiền, chốt tháng này (kèm tỉ lệ chốt của mình);
  // 4 danh sách: cần gọi ngay (quá hạn nhắc + quá 24 giờ), học thử sắp tới, tin nhắn chờ trả lời, danh sách chờ đã có lớp mở.
  const me = session.userId;
  const isSale = session.roles.includes("sale") && may("tuyen-sinh");
  const mine = leads.filter((l) => l.assigned_to === me || !l.assigned_to);
  const waiting = mine.filter((l) => l.status === "moi");
  const overdue = waiting.filter((l) => isOverdue(l, now));
  const reminders = mine
    .filter((l) => l.remind_on && l.remind_on <= today && (OPEN_STATUSES.includes(l.status) || l.status === "danh-sach-cho"))
    .sort((a, b) => (a.remind_on! < b.remind_on! ? -1 : 1));
  const payWait = mine.filter((l) => l.status === "cho-dong-tien");
  const closedMine = leads.filter((l) => l.closer_id === me && l.closed_at && vnDate(l.closed_at).slice(0, 7) === month);
  // Tỉ lệ chốt của tôi trong tháng: tôi chốt trong tháng / (tôi chốt + nhu cầu giao tôi chuyển Không thành trong tháng).
  const inMonth = (iso: string | null | undefined) => Boolean(iso) && vnDate(iso!).slice(0, 7) === month;
  const lostMine = leads.filter((l) => l.status === "khong-thanh" && l.assigned_to === me && inMonth(l.lost_at ?? l.updated_at));
  const myRate = closedMine.length + lostMine.length ? Math.round((closedMine.length / (closedMine.length + lostMine.length)) * 100) : null;
  const mm = Number(today.slice(5, 7));
  const callNow = [
    ...overdue.map((l) => ({ lead: l, pill: `Chờ ${ageText(l.created_at, now)}`, bad: true })),
    ...reminders.filter((l) => !overdue.includes(l)).map((l) => ({ lead: l, pill: l.remind_on! < today ? `Hẹn ${dmy(l.remind_on!)}` : "Hẹn hôm nay", bad: l.remind_on! < today })),
  ];
  const mineIds = new Set(mine.map((l) => l.id));
  const trialsSoon = sessions
    .filter((s) => s.kind === "hoc-thu" && s.status !== "huy" && s.lead_id && mineIds.has(s.lead_id) && new Date(s.ends_at).getTime() >= now && vnDate(s.starts_at) <= addDays(today, 7))
    .sort((a, b) => (a.starts_at < b.starts_at ? -1 : 1));
  const leadById = (id: string | null) => leads.find((l) => l.id === id);
  const [inbox, courses] = isSale
    ? await Promise.all([may("tin-nhan") ? getStaffThreads(session) : Promise.resolve([]), getAdminCourses(session.coach.id)])
    : [[], []];
  const unanswered = inbox.filter((th) => th.last?.from_student && !th.done);
  // Danh sách chờ có lớp mở: lớp đang tuyển (chưa kết thúc / huỷ) cùng khoá nhu cầu chọn, hoặc tên khoá / lớp nằm trong mục quan tâm.
  const openClasses = isSale ? classes.filter((c) => c.is_recruiting && (c.status === "sap-dien-ra" || c.status === "dang-dien-ra")) : [];
  const norm = (x: string) => x.trim().toLowerCase();
  const matchClass = (l: (typeof leads)[number]) => {
    const wants = l.interests.map(norm);
    return openClasses.find((c) => {
      const course = courses.find((k) => k.id === c.course_id)?.title;
      return (l.course_id && c.course_id === l.course_id) || wants.includes(norm(c.title)) || (course != null && wants.includes(norm(course)));
    });
  };
  const waitNewClass = mine
    .filter((l) => l.status === "danh-sach-cho")
    .map((l) => ({ lead: l, cls: matchClass(l) }))
    .filter((x): x is { lead: (typeof leads)[number]; cls: (typeof classes)[number] } => Boolean(x.cls));
  const hm = (iso: string) => new Intl.DateTimeFormat("vi-VN", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso));
  const dayLabel = (iso: string) => {
    const d = vnDate(iso);
    return d === today ? "Hôm nay" : d === addDays(today, 1) ? "Ngày mai" : dmy(d);
  };

  return (
    <>
      <PageHead icon="home" color="blue" title={`${greeting()}${session.memberName ? `, ${session.memberName.trim().split(/\s+/).pop()}` : ""}`} sub={summary}>
        {/* Việc cần xử lý: chuông nhỏ có số việc, bấm mở popup (04/12/2026, thay khối Cần xử lý và chuông trên thanh trên). */}
        <TodoButton groups={todo} href="?viec=1" />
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

      {isSale && (
        <section className="mb-5">
          <div className="h2">
            <span>
              Việc tuyển sinh của tôi
              <span className="sub mt-0.5 block font-normal">Nhu cầu giao cho bạn hoặc chưa giao ai</span>
            </span>
            <Link href={`${Z}/nhu-cau?sale=${me}`} className="btn sm">
              Nhu cầu của tôi <Icon name="right" size={14} />
            </Link>
          </div>
          <div className="card !p-0">
            <div className="kstrip !border-b-0">
              <Link href={`${Z}/nhu-cau?cot=moi`}>
                <span className="l">Mới chờ gọi</span>
                <b className="num">{waiting.length}</b>
                <span className={`s ${overdue.length ? "!text-bad" : ""}`}>
                  {overdue.length ? `${overdue.length} quá 24 giờ chưa gọi` : waiting.filter((l) => !l.assigned_to).length ? `${waiting.filter((l) => !l.assigned_to).length} chưa giao ai` : "Không ai chờ quá 24 giờ"}
                </span>
              </Link>
              <Link href={reminders[0] ? `${Z}/nhu-cau?id=${reminders[0].id}#chi-tiet` : `${Z}/nhu-cau?sale=${me}`}>
                <span className="l">Nhắc hôm nay</span>
                <b className={`num ${reminders.some((l) => l.remind_on! < today) ? "text-bad" : ""}`}>{reminders.length}</b>
                <span className="s">{reminders.some((l) => l.remind_on! < today) ? `${reminders.filter((l) => l.remind_on! < today).length} việc đã quá hạn` : "Theo ngày hẹn gọi lại"}</span>
              </Link>
              <Link href={`${Z}/nhu-cau?cot=cho-dong-tien`}>
                <span className="l">Chờ đóng tiền</span>
                <b className="num">{payWait.length}</b>
                <span className="s">Đã đồng ý học, chưa đóng</span>
              </Link>
              <Link href={`${Z}/nhu-cau?cot=da-chot&sale=${me}`}>
                <span className="l">Chốt tháng {mm}</span>
                <b className="num">{closedMine.length}</b>
                <span className="s">{myRate != null ? `Tỉ lệ chốt của bạn ${myRate}%` : "Tháng này chưa có kết quả"}</span>
              </Link>
            </div>
            <div className="grid lg:grid-cols-2">
              <SaleList
                title="Cần gọi ngay"
                hint="Quá 24 giờ chưa gọi và hẹn gọi lại đã tới"
                empty="Không có ai cần gọi gấp."
                more={callNow.length - 5}
                rows={callNow.slice(0, 5).map(({ lead: l, pill, bad }) => ({
                  key: l.id, href: `${Z}/nhu-cau?id=${l.id}#chi-tiet`, name: l.full_name,
                  sub: `${leadLabel(l.status)} · ${l.interests.join(", ") || (SHOW_PERSONAL ? l.phone : "")}`, pill, tone: bad ? "bad" : "warn",
                }))}
              />
              <SaleList
                title="Học thử sắp tới"
                hint="7 ngày tới — nhắc khách trước buổi"
                empty="Chưa có buổi học thử nào trong 7 ngày tới."
                more={trialsSoon.length - 5}
                rows={trialsSoon.slice(0, 5).map((s) => {
                  const l = leadById(s.lead_id);
                  return {
                    key: s.id, href: `${Z}/nhu-cau?id=${s.lead_id}#chi-tiet`, name: l?.full_name ?? "Học thử",
                    sub: [venueName(s.venue_id), personName(teacherOf(s))].filter(Boolean).join(" · ") || "Chưa xếp sân",
                    pill: `${dayLabel(s.starts_at)} ${hm(s.starts_at)}`, tone: vnDate(s.starts_at) === today ? "warn" : "n",
                  };
                })}
              />
              {may("tin-nhan") && (
                <SaleList
                  title="Tin nhắn chờ trả lời"
                  hint="Học viên nhắn trung tâm, chưa ai trả lời"
                  empty="Đã trả lời hết tin nhắn."
                  more={unanswered.length - 5}
                  rows={unanswered.slice(0, 5).map((th) => ({
                    key: th.id, href: `${Z}/tin-nhan?t=${th.id}`, name: th.student.name,
                    sub: th.last?.body ?? "", pill: ago(th.last!.created_at), tone: now - new Date(th.last!.created_at).getTime() > 86_400_000 ? "bad" : "warn",
                  }))}
                />
              )}
              <SaleList
                title="Danh sách chờ đã có lớp"
                hint="Lớp đang tuyển đúng khoá họ chờ — gọi báo ngay"
                empty="Chưa có lớp mở cho người trong danh sách chờ."
                more={waitNewClass.length - 5}
                rows={waitNewClass.slice(0, 5).map(({ lead: l, cls }) => ({
                  key: l.id, href: `${Z}/nhu-cau?id=${l.id}#chi-tiet`, name: l.full_name,
                  sub: `${cls.title}${cls.start_date ? ` · khai giảng ${dmy(cls.start_date)}` : ""}`, pill: "Có lớp", tone: "good",
                }))}
              />
            </div>
          </div>
        </section>
      )}

      {/* Lịch dạy sắp tới (dạng thẻ sự kiện như NexusZone Play) */}
      {showSchedule && (
      <section className="card">
        <div className="h2">
          <span>
            Lịch dạy sắp tới
            <span className="sub mt-0.5 block font-normal">Đang diễn ra và 14 ngày tới</span>
          </span>
          {canOpen(session, lichHref) && (
            <Link href={lichHref} className="btn sm">
              Lịch dạy <Icon name="right" size={14} />
            </Link>
          )}
        </div>
        {upcoming.length === 0 && <p className="sub">Chưa có buổi nào trong 14 ngày tới.</p>}
        <div className="grid gap-3 lg:grid-cols-2">
          {upcoming.map((s) => {
            const c = classOf(s.class_id);
            return (
              <SessionCard
                key={s.id}
                s={s}
                href={canOpen(session, `${Z}/lich-day/${s.id}`) ? `${Z}/lich-day/${s.id}` : null}
                title={titleOf(s)}
                format={formatOf(s)}
                coach={personName(teacherOf(s))}
                venue={venueName(s.venue_id)}
                enrolled={s.class_id ? enrolledIn(s.class_id) : 1}
                max={c?.max_students ?? null}
                state={sessionState(s, now, Boolean(c?.is_recruiting), today)}
              />
            );
          })}
        </div>
      </section>

      )}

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

      {/* Nổi bật tháng này: 3 cột top 3 */}
      <section className="card mt-5 !p-0">
        <div className="rankhead">
          <h2>Nổi bật tháng {mm}</h2>
          {may("thong-ke") && <Link href={`${Z}/thong-ke/xep-hang`}>Bảng xếp hạng →</Link>}
        </div>
        <RankCards {...ranks} limit={3} />
      </section>

      <div className={`mt-5 grid items-start gap-5 ${may("tuyen-sinh") && latest.length > 0 ? "xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]" : "lg:grid-cols-2"}`}>
        {may("tuyen-sinh") && latest.length > 0 && (
          <section className="card min-w-0 !p-0">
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
        {/* Sinh nhật */}
        <section className="card min-w-0">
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
                  {b.student && may("hoc-vien") ? (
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
                {b.student && may("hoc-vien-sua") ? (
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
      {sp.viec && <TodoPopup groups={todo} closeHref={Z} />}
    </>
  );
}

type SaleRow = { key: string; href: string; name: string; sub: string; pill: string; tone: "bad" | "warn" | "good" | "n" };

/** Một danh sách ngắn trong khối "Việc tuyển sinh của tôi" (tối đa 5 dòng, còn lại ghi số). */
function SaleList({ title, hint, empty, rows, more }: { title: string; hint: string; empty: string; rows: SaleRow[]; more: number }) {
  return (
    <div className="border-t border-[var(--color-line)] px-[22px] py-4 lg:[&:nth-child(even)]:border-l">
      <div className="h3 !mb-0">{title}</div>
      <p className="sub mb-1">{hint}</p>
      {rows.length === 0 && <p className="sub py-2">{empty}</p>}
      <div>
      {rows.map((r) => (
        <Link key={r.key} href={r.href} className="divide-row flex items-center gap-3 py-2.5 first:border-t-0">
          <Avatar name={r.name} size={32} soft />
          <span className="min-w-0 flex-1">
            <b className="block truncate font-medium">{r.name}</b>
            <span className="sub block truncate">{r.sub}</span>
          </span>
          <span className={`pill ${r.tone}`}>{r.pill}</span>
        </Link>
      ))}
      </div>
      {more > 0 && <p className="sub pt-1">Còn {more} nữa.</p>}
    </div>
  );
}
