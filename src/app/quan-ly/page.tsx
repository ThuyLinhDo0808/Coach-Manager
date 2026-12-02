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
import { monthRange, totals, trieu } from "@/lib/money";
import { moneyDb } from "@/lib/money-data";
import { teachingFor } from "@/lib/teaching-data";
import { addDays, dayLabel, daysToBirthday, dmy, nowMs, vnDate, vnIso, vnTime } from "@/lib/time";

export const metadata = { title: "Tổng quan" };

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
  const [leads, students, classes, venues, enrollments, recent] = await Promise.all([
    can(session, "tuyen-sinh") ? getLeads(session.coach.id) : Promise.resolve([]), t.students(), t.classes(), t.venues(), t.enrollments(),
    t.sessionsBetween(vnIso(addDays(today, -14), "00:00"), vnIso(addDays(today, 8), "00:00")),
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

  const pipeline: [string, number][] = [
    ["Mới", counts.moi], ["Đã liên hệ", counts["da-lien-he"]], ["Học thử", counts["hen-hoc-thu"]],
    ["Chờ đóng tiền", counts["cho-dong-tien"]], ["Đã chốt (tháng)", closedThisMonth],
  ];
  const todoCount = todo.reduce((n, g) => n + g.items.length, 0);
  const summary = [
    todays.length ? `${todays.length} buổi học hôm nay` : "Hôm nay không có buổi học",
    may("tuyen-sinh") && counts.moi ? `${counts.moi} nhu cầu mới chờ gọi` : null,
    todoCount ? `${todoCount} việc cần xử lý` : null,
  ].filter(Boolean).join(", ") + ".";
  const lichHref = may("lich-trung-tam") ? `${Z}/lich-day` : `${Z}/lich-day/cua-toi`;
  // Dải ngày trong tuần (thứ 2 → CN) và số buổi mỗi ngày.
  const dow = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - dow));
  const perDay = (d: string) => recent.filter((s) => vnDate(s.starts_at) === d && s.status !== "huy" && mine(s)).length;
  const weekCount = week.reduce((n, d) => n + perDay(d), 0);
  const now = nowMs();
  const listed = todays.length ? todays : soon;
  const maxFunnel = Math.max(1, ...pipeline.map(([, n]) => n));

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
        {may("lop-sua") && (
          <Link href={`${Z}/khoa-hoc?them=1`} className="btn primary">
            <Icon name="plus" /> Tạo lịch học
          </Link>
        )}
      </PageHead>

      <div className="kpis">
        {may("tuyen-sinh") && (
          <Link href={`${Z}/nhu-cau`} className="card kpi">
            <div className="l">Nhu cầu mới</div>
            <div className="v">{counts.moi}</div>
            <div className="s">{overdue.length ? `${overdue.length} quá 24 giờ chưa gọi` : `${open} nhu cầu đang mở`}</div>
          </Link>
        )}
        <Link href={lichHref} className="card kpi">
          <div className="l">Buổi hôm nay</div>
          <div className="v">{todays.length}</div>
          <div className="s">{todayStudents ? `${todayStudents} học viên` : "trong lịch của bạn"}</div>
        </Link>
        {may("hoc-vien") && (
          <Link href={`${Z}/hoc-vien`} className="card kpi">
            <div className="l">Đang học</div>
            <div className="v">{active.length}</div>
            <div className="s">{newThisMonth ? `+${newThisMonth} học viên trong tháng` : "học viên"}</div>
          </Link>
        )}
        {monthSum ? (
          <Link href={`${Z}/thu-chi`} className="card kpi">
            <div className="l">Thu tháng này</div>
            <div className="v">{trieu(monthSum.thu)}</div>
            <div className="s">Còn lại {trieu(monthSum.net)}{openOffers.length ? ` · ${openOffers.length} offer mở` : ""}</div>
          </Link>
        ) : may("tuyen-sinh") ? (
          <Link href={`${Z}/nhu-cau`} className="card kpi">
            <div className="l">Đã chốt tháng này</div>
            <div className="v">{closedThisMonth}</div>
            <div className="s">{open} nhu cầu đang mở</div>
          </Link>
        ) : null}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-5">
          {may("tuyen-sinh") && (
            <section className="card">
              <h2 className="h2">
                <span>
                  Nhu cầu &amp; chốt khoá
                  <span className="sub mt-0.5 block font-normal">{open} đang mở · {closedThisMonth} đã chốt trong tháng</span>
                </span>
                <Link href={`${Z}/nhu-cau`} className="btn ghost">Mở bảng</Link>
              </h2>
              <div className="grid gap-2.5">
                {pipeline.map(([label, n], i) => (
                  <Link key={label} href={`${Z}/nhu-cau`} className="grid grid-cols-[120px_minmax(0,1fr)_32px] items-center gap-3 text-[13.5px]">
                    <span className="text-muted">{label}</span>
                    <span className="h-7 overflow-hidden rounded-[8px] bg-[#f3f5f8]">
                      <span className="block h-full rounded-[8px]" style={{ width: `${Math.max(n ? 6 : 0, (n / maxFunnel) * 100)}%`, background: i === 4 ? "var(--color-lime)" : `rgba(11, 31, 63, ${0.25 + i * 0.17})` }} />
                    </span>
                    <b className="num text-right font-semibold">{n}</b>
                  </Link>
                ))}
              </div>
            </section>
          )}

          <section className="card">
            <h2 className="h2">
              <span>
                Cần xử lý
                <span className="sub mt-0.5 block font-normal">{todoCount ? `${todoCount} việc cần làm hôm nay` : "Không còn việc tồn"}</span>
              </span>
              {may("can-xu-ly") && <Link href={`${Z}/can-xu-ly`} className="btn ghost">Xem hết</Link>}
            </h2>
            {todo.map((g, i) => (
              <div key={g.key} className={`flex items-center gap-3 py-3 ${i ? "divide-row" : ""}`}>
                <Tile icon={g.icon} color={g.color} />
                <div className="min-w-0 flex-1">
                  <b className="block truncate font-medium">{g.title}</b>
                  <div className="sub truncate">{g.items.slice(0, 2).map((x) => x.title).join(", ")}{g.items.length > 2 ? ` và ${g.items.length - 2} việc nữa` : ""}</div>
                </div>
                <span className="pill n num">{g.items.length}</span>
                <Link href={g.items.length === 1 || !may("can-xu-ly") ? g.items[0].href : `${Z}/can-xu-ly`} className="btn sm">Mở</Link>
              </div>
            ))}
          </section>
        </div>

        <div className="grid gap-5">
          <section className="card">
            <h2 className="h2">
              <span>
                Tháng {today.slice(5, 7)}/{year}
                <span className="sub mt-0.5 block font-normal">{weekCount} buổi trong tuần này</span>
              </span>
              <Link href={lichHref} className="btn ghost">Xem lịch</Link>
            </h2>
            <div className="week mb-4">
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
            <div className="mb-1 text-[13px] font-medium text-muted">{todays.length ? "Hôm nay" : soon.length ? "Hôm nay trống · sắp tới" : "Hôm nay không có buổi nào"}</div>
            {listed.map((s) => {
              const done = s.status === "da-day";
              const live = !done && new Date(s.starts_at).getTime() <= now && new Date(s.ends_at).getTime() >= now;
              const n = s.class_id ? enrolledIn(s.class_id) : 1;
              const isToday = vnDate(s.starts_at) === today;
              return (
                <Link key={s.id} href={`${Z}/lich-day/${s.id}${done ? "#nhan-xet" : ""}`} className={`slot ${live ? "now" : ""}`}>
                  <span className="t">{isToday ? vnTime(s.starts_at) : dmy(vnDate(s.starts_at))}</span>
                  <span className="bar" style={{ background: done ? "#c9d1dd" : live ? "var(--color-lime2)" : undefined }} />
                  <span className="min-w-0">
                    <b className="block truncate font-medium">{s.kind === "hoc-thu" ? `Học thử · ${s.title ?? ""}` : `${className(s.class_id) ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}` : ""}`}</b>
                    <span className="sub block truncate">{[isToday ? null : vnTime(s.starts_at), venueName(s.venue_id), `${n} học viên`].filter(Boolean).join(" · ")}</span>
                  </span>
                  <span className={`pill ${done ? "good" : live ? "warn" : "n"}`}>{done ? "Đã dạy" : live ? "Đang dạy" : isToday ? "Sắp tới" : dayLabel(vnDate(s.starts_at)).split(",")[0]}</span>
                </Link>
              );
            })}
          </section>

          {may("hoc-vien") && (
            <section className="card">
              <h2 className="h2">
                <span>
                  Sinh nhật
                  <span className="sub mt-0.5 block font-normal">7 ngày tới</span>
                </span>
              </h2>
              {birthdays.length === 0 && <div className="sub">Không có sinh nhật nào trong 7 ngày tới.</div>}
              {birthdays.map(({ s, days }) => {
                const turning = year + (s.birth_date!.slice(5) < today.slice(5) ? 1 : 0) - Number(s.birth_date!.slice(0, 4));
                const gifted = s.birthday_gift_year === year;
                return (
                  <div key={s.id} className="divide-row flex items-center gap-3 py-2.5 first:border-t-0">
                    <Avatar name={s.full_name} size={36} soft />
                    <Link href={`${Z}/hoc-vien/${s.id}`} className="min-w-0 flex-1">
                      <b className="block truncate font-medium">{s.full_name}</b>
                      <div className="sub">{days === 0 ? "Hôm nay" : dmy(addDays(today, days))} · {turning} tuổi</div>
                    </Link>
                    <form action={markBirthdayGift}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="year" value={year} />
                      {gifted && <input type="hidden" name="undo" value="1" />}
                      <button className="btn sm" title={gifted ? "Bấm để bỏ đánh dấu" : "Đánh dấu đã chúc / tặng quà"}>
                        <Icon name="gift" size={15} /> {gifted ? "Đã chúc" : "Chúc"}
                      </button>
                    </form>
                  </div>
                );
              })}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
