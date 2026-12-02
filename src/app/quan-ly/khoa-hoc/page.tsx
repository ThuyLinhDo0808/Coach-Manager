import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHead } from "@/components/admin-shell";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { requirePerm } from "@/lib/auth";
import { formatVnd } from "@/lib/format";
import { ClassFormatsForm } from "@/components/class-formats-form";
import { readClassFormats } from "@/lib/class-formats";
import { readTeachPrices } from "@/lib/teach-price";
import { CLASS_STATUSES, FORMATS, type ClassStatus } from "@/lib/teaching";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";

export const metadata = { title: "Lớp" };

/**
 * Lớp & khoá học: quản lý và thống kê từng lớp của từng coach (tạo lịch dạy nằm ở Lịch › Tạo lịch dạy).
 * Trên cùng: bảng theo coach (lớp, buổi đã dạy / tổng, học viên đang học, tỉ lệ có mặt); dưới: thẻ từng lớp có số liệu.
 */
export default async function KhoaHocLopPage({ searchParams }: { searchParams: Promise<{ tt?: string; them?: string; coach?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("lop");
  const Z = session.base;
  if (sp.them) redirect(`${Z}/lich-day/tao`);
  const t = await teachingFor(session);
  const [classes, venues, courses, enrollments, members, attendance] = await Promise.all([t.classes(), t.venues(), t.courses(), t.enrollments(), t.members(), t.attendanceAll()]);
  const people = peopleOf(members);
  const settings = (session.coach.settings ?? {}) as { class_formats?: unknown; teach_prices?: unknown };
  const prices = readTeachPrices(settings.teach_prices);
  const k = (n: number) => `${new Intl.NumberFormat("vi-VN").format(Math.round(n / 1000))}k`;
  const formatStats = Object.fromEntries(
    FORMATS.map((f) => {
      const ps = prices.filter((p) => p.format === f.value).map((p) => p.price);
      const lo = Math.min(...ps);
      const hi = Math.max(...ps);
      return [
        f.value,
        {
          open: classes.filter((c) => c.format === f.value && (c.status === "dang-dien-ra" || c.status === "sap-dien-ra")).length,
          price: ps.length ? (lo === hi ? k(lo) : `${k(lo)}–${k(hi)}`) : null,
        },
      ];
    }),
  );
  const sessions = await t.sessionsOfClasses(classes.map((c) => c.id));
  const coaches = withRole(people, "coach", "chu").filter((p) => classes.some((c) => c.main_coach_id === p.id));
  const byCoach = sp.coach ? classes.filter((c) => c.main_coach_id === sp.coach) : classes;
  const tab = (CLASS_STATUSES.some((s) => s.value === sp.tt) ? sp.tt : "dang-dien-ra") as ClassStatus | "tuyen";
  const isRecruitTab = sp.tt === "tuyen";
  const open = (c: (typeof classes)[number]) => c.is_recruiting && c.status !== "huy" && c.status !== "da-ket-thuc";
  const list = isRecruitTab ? byCoach.filter(open) : byCoach.filter((c) => c.status === tab);
  const count = (s: ClassStatus) => byCoach.filter((c) => c.status === s).length;
  const tabs: [string, string, number][] = [
    ["dang-dien-ra", "Đang diễn ra", count("dang-dien-ra")],
    ["sap-dien-ra", "Sắp diễn ra", count("sap-dien-ra")],
    ["tuyen", "Đang tuyển", byCoach.filter(open).length],
    ["da-ket-thuc", "Đã kết thúc", count("da-ket-thuc")],
    ["huy", "Đã huỷ", count("huy")],
  ];
  const q = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ tt: sp.tt, coach: sp.coach, ...patch })) if (v) p.set(k, v);
    return `${Z}/khoa-hoc?${p}`;
  };

  // Số liệu một lớp: buổi đã dạy / tổng, học viên đang học, tỉ lệ có mặt (có mặt ÷ có mặt + vắng).
  const statsOf = (classIds: string[]) => {
    const ss = sessions.filter((s) => s.class_id && classIds.includes(s.class_id) && s.status !== "huy");
    const ids = new Set(ss.map((s) => s.id));
    const att = attendance.filter((a) => ids.has(a.session_id));
    const present = att.filter((a) => a.status === "co-mat").length;
    const marked = att.filter((a) => a.status === "co-mat" || a.status === "vang").length;
    return {
      done: ss.filter((s) => s.status === "da-day").length,
      total: ss.length,
      students: enrollments.filter((e) => classIds.includes(e.class_id) && e.status === "dang-hoc").length,
      rate: marked ? Math.round((present / marked) * 100) : null,
    };
  };
  const coachRows = coaches.map((p) => {
    const mine = classes.filter((c) => c.main_coach_id === p.id && c.status !== "huy");
    return { p, active: mine.filter((c) => c.status === "dang-dien-ra").length, all: mine.length, ...statsOf(mine.map((c) => c.id)) };
  });

  return (
    <>
      <PageHead icon="book" color="indigo" title="Lớp" sub={`Hình thức lớp 1:1 – 1:4 · ${count("dang-dien-ra")} lớp đang diễn ra · ${count("sap-dien-ra")} sắp diễn ra`} />
      <ClassFormatsForm formats={readClassFormats(settings.class_formats)} stats={formatStats} canEdit={session.perms.includes("goi-buoi")} />

      {coachRows.length > 0 && (
        <section className="card mb-5 !p-0">
          <div className="h2 !mb-0 p-[22px] pb-3">
            <span>
              Theo coach
              <span className="sub mt-0.5 block font-normal">Bấm một coach để xem lớp của coach đó</span>
            </span>
            {sp.coach && (
              <Link href={q({ coach: undefined })} className="btn sm">
                Mọi coach
              </Link>
            )}
          </div>
          <table className="tbl hide-m">
            <thead>
              <tr>
                <th className="!pl-[22px]">Coach</th>
                <th className="text-right">Lớp đang dạy</th>
                <th className="text-right">Buổi đã dạy</th>
                <th className="text-right">Học viên đang học</th>
                <th className="!pr-[22px] text-right">Tỉ lệ có mặt</th>
              </tr>
            </thead>
            <tbody>
              {coachRows.map((r) => (
                <tr key={r.p.id} className={sp.coach === r.p.id ? "[&>td]:!bg-[var(--color-soft)]" : ""}>
                  <td className="!pl-[22px]">
                    <Link href={q({ coach: r.p.id })} className="flex items-center gap-3">
                      <Avatar name={r.p.name} size={32} soft />
                      <b className="font-medium">{r.p.name}</b>
                    </Link>
                  </td>
                  <td className="num text-right">
                    {r.active} <span className="sub">/ {r.all}</span>
                  </td>
                  <td className="num text-right">
                    {r.done} <span className="sub">/ {r.total}</span>
                  </td>
                  <td className="num text-right">{r.students}</td>
                  <td className="num !pr-[22px] text-right">{r.rate == null ? <span className="text-faint">—</span> : `${r.rate}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="only-m px-4 pb-3">
            {coachRows.map((r) => (
              <Link key={r.p.id} href={q({ coach: r.p.id })} className="divide-row flex items-center gap-3 py-3 first:border-t-0">
                <Avatar name={r.p.name} size={34} soft />
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-medium">{r.p.name}</b>
                  <span className="sub block">
                    {r.active} lớp · {r.done}/{r.total} buổi · {r.students} học viên
                  </span>
                </span>
                <span className="num">{r.rate == null ? "—" : `${r.rate}%`}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="seg mb-3.5">
        {tabs.map(([v, l, n]) => (
          <Link key={v} href={q({ tt: v })} className={(isRecruitTab ? "tuyen" : tab) === v ? "on" : ""}>
            {l} {n}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="card text-muted">
          Chưa có lớp nào ở mục này. Mở lớp mới ở{" "}
          <Link href={`${Z}/lich-day/tao`} className="font-semibold text-navy">
            Lịch › Tạo lịch dạy
          </Link>
          .
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const st = statsOf([c.id]);
            const venue = venues.find((v) => v.id === c.venue_id)?.name;
            const coach = people.find((p) => p.id === c.main_coach_id)?.name;
            const pct = st.total ? Math.round((st.done / st.total) * 100) : 0;
            return (
              <Link key={c.id} href={`${Z}/khoa-hoc/${c.id}`} className="card flex flex-col gap-3 transition-transform hover:-translate-y-0.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-faint">{courses.find((x) => x.id === c.course_id)?.title ?? "Lớp riêng"}</div>
                    <h3 className="h3 mt-0.5 mb-0 truncate text-[16px]">{c.title}</h3>
                  </div>
                  {c.is_recruiting ? <span className="pill good">Đang tuyển</span> : c.price != null && <span className="num font-bold">{formatVnd(c.price)}</span>}
                </div>
                <div className="grid gap-1 text-[13.5px] text-muted">
                  <span className="flex items-center gap-2">
                    <Icon name="cal" size={15} /> {c.schedule_text || "Chưa có lịch"}
                  </span>
                  <span className="flex items-center gap-2">
                    <Icon name="users" size={15} /> {[coach ? `Coach ${coach}` : null, venue].filter(Boolean).join(" · ") || "—"}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <span className="rounded-[12px] bg-[var(--color-soft)] p-2">
                    <b className="num block text-[16px]">
                      {st.done}/{st.total}
                    </b>
                    <span className="sub">buổi</span>
                  </span>
                  <span className="rounded-[12px] bg-[var(--color-soft)] p-2">
                    <b className="num block text-[16px]">
                      {st.students}
                      {c.max_students ? `/${c.max_students}` : ""}
                    </b>
                    <span className="sub">học viên</span>
                  </span>
                  <span className="rounded-[12px] bg-[var(--color-soft)] p-2">
                    <b className="num block text-[16px]">{st.rate == null ? "—" : `${st.rate}%`}</b>
                    <span className="sub">có mặt</span>
                  </span>
                </div>
                <div className="mt-auto h-2 overflow-hidden rounded-full bg-[var(--color-track)]" aria-hidden>
                  <div className="h-full rounded-full bg-navy" style={{ width: `${pct}%` }} />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
