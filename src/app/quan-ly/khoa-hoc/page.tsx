import Link from "next/link";
import { canOpen } from "@/lib/access";
import { redirect } from "next/navigation";
import { PageHead } from "@/components/admin-shell";
import { Icon } from "@/components/icon";
import { requirePerm } from "@/lib/auth";
import { formatVnd } from "@/lib/format";
import { CLASS_PHASES, classPhase } from "@/lib/teaching";
import { nowMs } from "@/lib/time";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";

export const metadata = { title: "Danh sách khoá học" };

/**
 * Lịch › Danh sách khoá học: quản lý và thống kê từng lớp của từng coach (tạo khoá học nằm ở Lịch › Tạo khoá học).
 * Trên cùng: bảng theo coach (lớp, buổi đã dạy / tổng, học viên đang học, tỉ lệ có mặt); dưới: thẻ từng lớp có số liệu.
 */
export default async function KhoaHocLopPage({ searchParams }: { searchParams: Promise<{ tt?: string; them?: string; coach?: string; q?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("lop");
  const Z = session.base;
  if (sp.them) redirect(`${Z}/lich-day/tao`);
  const t = await teachingFor(session);
  const [classes, venues, courses, enrollments, members, attendance] = await Promise.all([t.classes(), t.venues(), t.courses(), t.enrollments(), t.members(), t.attendanceAll()]);
  const people = peopleOf(members);
  const sessions = await t.sessionsOfClasses(classes.map((c) => c.id));
  const kw = (sp.q ?? "").trim().toLowerCase();
  const venueOf = (id: string | null) => venues.find((v) => v.id === id)?.name ?? "";
  const coachOf = (id: string | null) => people.find((p) => p.id === id)?.name ?? "";
  const courseOf = (id: string | null) => courses.find((x) => x.id === id)?.title ?? "";
  // Lọc theo coach + tìm theo tên khoá, khoá học, sân, tên coach.
  const byCoach = classes.filter(
    (c) =>
      (!sp.coach || c.main_coach_id === sp.coach) &&
      (!kw || `${c.title} ${courseOf(c.course_id)} ${venueOf(c.venue_id)} ${coachOf(c.main_coach_id)} ${c.schedule_text ?? ""}`.toLowerCase().includes(kw)),
  );
  const coachList = withRole(people, "coach", "chu");
  type Phase = (typeof CLASS_PHASES)[number]["value"];
  const tab = (CLASS_PHASES.some((s) => s.value === sp.tt) ? sp.tt : "dang-dien-ra") as Phase;
  const now = nowMs();
  const phaseOf = (c: (typeof classes)[number]) => classPhase(c.status, sessions.filter((s) => s.class_id === c.id), now);
  const list = byCoach.filter((c) => phaseOf(c) === tab);
  // Nhiều coach: chia nhóm theo coach dạy chính (tên A→Z), trong nhóm xếp theo tên khoá.
  const groupsByCoach = [...new Set(list.map((c) => c.main_coach_id ?? ""))]
    .sort((a, b) => (!a ? 1 : !b ? -1 : coachOf(a).localeCompare(coachOf(b), "vi")))
    .map((id) => [id, list.filter((c) => (c.main_coach_id ?? "") === id).sort((a, b) => a.title.localeCompare(b.title, "vi"))] as const);
  const count = (s: Phase) => byCoach.filter((c) => phaseOf(c) === s).length;
  const tabs: [string, string, number][] = CLASS_PHASES.map((p) => [p.value, p.label, count(p.value)]);
  const q = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ tt: sp.tt, coach: sp.coach, q: sp.q, ...patch })) if (v) p.set(k, v);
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

  return (
    <>
      <PageHead icon="book" color="indigo" title="Danh sách khoá học" sub={`${count("dang-dien-ra")} khoá đang diễn ra · ${count("sap-dien-ra")} sắp diễn ra · ${count("da-ket-thuc")} đã kết thúc`} />


      <form className="card mb-3.5 flex flex-wrap items-center gap-2 !p-3" role="search">
        {sp.tt && <input type="hidden" name="tt" value={sp.tt} />}
        <input name="q" defaultValue={sp.q ?? ""} className="input !h-10 min-w-[200px] flex-1" placeholder="Tìm theo tên khoá, khoá học, sân, coach…" aria-label="Tìm khoá học" />
        {coachList.length > 1 && (
          <select name="coach" defaultValue={sp.coach ?? ""} className="input !h-10 !w-auto" aria-label="Lọc theo coach">
            <option value="">Mọi coach</option>
            {coachList.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
        <button className="btn sm primary">Tìm</button>
        {(sp.q || sp.coach) && (
          <Link href={`${Z}/khoa-hoc${sp.tt ? `?tt=${sp.tt}` : ""}`} className="btn sm ghost">
            Xoá lọc
          </Link>
        )}
      </form>

      <div className="seg mb-3.5">
        {tabs.map(([v, l, n]) => (
          <Link key={v} href={q({ tt: v })} className={tab === v ? "on" : ""}>
            {l} {n}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="card text-muted">
          Chưa có khoá học nào ở mục này.
          {canOpen(session, `${Z}/lich-day/tao`) && (
            <>
              {" "}Mở khoá mới ở{" "}
              <Link href={`${Z}/lich-day/tao`} className="font-semibold text-navy">
                Lịch › Tạo khoá học
              </Link>
              .
            </>
          )}
        </div>
      ) : (
        <div className="grid gap-6">
          {groupsByCoach.map(([coachId, rows]) => (
            <section key={coachId || "none"}>
              {groupsByCoach.length > 1 && (
                <h2 className="mb-2.5 flex items-center gap-2 text-[15px] font-semibold">
                  {coachId ? `Coach ${coachOf(coachId) || "?"}` : "Chưa phân coach"}
                  <span className="font-normal text-faint">{rows.length} khoá</span>
                </h2>
              )}
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {rows.map((c) => {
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
                  {c.price != null && <span className="num font-bold">{formatVnd(c.price)}</span>}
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
            </section>
          ))}
        </div>
      )}
    </>
  );
}
