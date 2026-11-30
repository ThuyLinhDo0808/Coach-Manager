import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { requirePerm } from "@/lib/auth";
import { summarizeSkills, TREND_LABEL, type SkillTrend } from "@/lib/skills";
import { SKILLS } from "@/lib/teaching";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import { dmy, nowMs, vnDate } from "@/lib/time";

export const metadata = { title: "Tiến độ kỹ năng" };

const TRENDS: SkillTrend[] = ["tien-bo", "dung-yen", "giam", "mot-lan", "chua-cham"];

// Tiến độ kỹ năng của học viên đang học: điểm 1–5 lần đầu → gần nhất cho từng kỹ năng (từ nhận xét sau buổi),
// xu hướng, DUPR. Khu Coach chỉ thấy học viên lớp mình (teachingFor).
export default async function TienDoKyNangPage({ searchParams }: { searchParams: Promise<{ lop?: string; coach?: string; xu?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("hoc-vien");
  const Z = session.base;
  const t = await teachingFor(session);
  const [students, enrollments, classes, members, scores] = await Promise.all([t.students(), t.enrollments(), t.classes(), t.members(), t.feedbackScoresAll()]);
  const sessions = await t.sessionsByIds([...new Set(scores.map((f) => f.session_id))]);
  const startsOf = new Map(sessions.map((s) => [s.id, s.starts_at]));
  const people = peopleOf(members);
  const now = nowMs();

  const active = enrollments.filter((e) => e.status === "dang-hoc");
  const rows = students
    .filter((st) => st.status === "dang-hoc")
    .map((st) => {
      const enr = active.find((e) => e.student_id === st.id);
      const cls = classes.find((c) => c.id === enr?.class_id);
      const fb = scores
        .filter((f) => f.student_id === st.id && startsOf.has(f.session_id))
        .map((f) => ({ starts_at: startsOf.get(f.session_id)!, scores: f.scores }));
      return { st, cls, sum: summarizeSkills(fb, now) };
    })
    .filter((r) => (!sp.lop || r.cls?.id === sp.lop) && (!sp.coach || r.cls?.main_coach_id === sp.coach));
  const shown = rows
    .filter((r) => !sp.xu || (sp.xu === "lau" ? r.sum.stale : r.sum.trend === sp.xu))
    .sort((a, b) => (b.sum.delta ?? -99) - (a.sum.delta ?? -99) || a.st.full_name.localeCompare(b.st.full_name));
  const count = (tr: SkillTrend) => rows.filter((r) => r.sum.trend === tr).length;
  const stale = rows.filter((r) => r.sum.stale).length;
  const duprGains = rows.map((r) => (r.st.dupr_start != null && r.st.dupr_current != null ? Number(r.st.dupr_current) - Number(r.st.dupr_start) : null)).filter((v): v is number => v != null);
  const duprAvg = duprGains.length ? Math.round((duprGains.reduce((a, b) => a + b, 0) / duprGains.length) * 100) / 100 : null;

  const q = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const next = { lop: sp.lop, coach: sp.coach, xu: sp.xu, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
    const s = p.toString();
    return `${Z}/hoc-vien/ky-nang${s ? `?${s}` : ""}`;
  };
  const coachOptions = withRole(people, "coach", "chu").filter((p) => classes.some((c) => c.main_coach_id === p.id));
  const cell = (first: number | null, last: number | null) =>
    last == null ? <span className="text-faint">—</span> : (
      <span className="num">
        {first !== last && <span className="text-faint">{first} → </span>}
        <b className={last > (first ?? last) ? "text-good" : last < (first ?? last) ? "text-bad" : ""}>{last}</b>
      </span>
    );

  return (
    <>
      <PageHead icon="users" color="violet" title="Tiến độ kỹ năng" sub={`${rows.length} học viên đang học · điểm 1–5 từ nhận xét sau buổi`} />

      <div className="kpis">
        <Link href={q({ xu: sp.xu === "tien-bo" ? undefined : "tien-bo" })} className="card kpi"><div className="l">Tiến bộ</div><div className="v">{count("tien-bo")}</div><div className="s">tăng ≥ 0,5 điểm trung bình</div></Link>
        <Link href={q({ xu: sp.xu === "dung-yen" ? undefined : "dung-yen" })} className="card kpi"><div className="l">Đứng yên</div><div className="v">{count("dung-yen")}</div><div className="s">cần đổi cách dạy?</div></Link>
        <Link href={q({ xu: sp.xu === "lau" ? undefined : "lau" })} className="card kpi"><div className="l">Lâu chưa chấm</div><div className="v">{stale + count("chua-cham")}</div><div className="s">quá 30 ngày hoặc chưa chấm</div></Link>
        <div className="card kpi"><div className="l">DUPR tăng trung bình</div><div className="v">{duprAvg == null ? "—" : `${duprAvg > 0 ? "+" : ""}${duprAvg}`}</div><div className="s">{duprGains.length} học viên có DUPR đầu và hiện tại</div></div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <form className="flex flex-wrap gap-2" action={`${Z}/hoc-vien/ky-nang`}>
          <select name="lop" defaultValue={sp.lop ?? ""} className="input" style={{ height: 40, width: "auto" }} aria-label="Lớp">
            <option value="">Mọi lớp</option>
            {classes.filter((c) => c.status === "dang-dien-ra" || c.id === sp.lop).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          {coachOptions.length > 1 && (
            <select name="coach" defaultValue={sp.coach ?? ""} className="input" style={{ height: 40, width: "auto" }} aria-label="Coach">
              <option value="">Mọi coach</option>
              {coachOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
          {sp.xu && <input type="hidden" name="xu" value={sp.xu} />}
          <button className="btn sm navy">Lọc</button>
        </form>
        <nav className="seg" aria-label="Xu hướng">
          <Link href={q({ xu: undefined })} className={!sp.xu ? "on" : ""}>Tất cả</Link>
          {TRENDS.map((tr) => (
            <Link key={tr} href={q({ xu: tr })} className={sp.xu === tr ? "on" : ""}>{TREND_LABEL[tr][0]}</Link>
          ))}
        </nav>
      </div>

      <div className="card">
        {shown.length === 0 && <div className="text-muted">Không có học viên nào khớp bộ lọc. Điểm kỹ năng được chấm ở trang buổi học sau khi điểm danh.</div>}
        {shown.length > 0 && (
          <>
            <div className="hide-m overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Học viên</th><th>Lớp</th>
                    {SKILLS.map(([k, label]) => <th key={k} className="text-right!">{label}</th>)}
                    <th className="text-right!">Trung bình</th><th className="text-right!">DUPR</th><th>Xu hướng</th><th>Chấm gần nhất</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map(({ st, cls, sum }) => (
                    <tr key={st.id}>
                      <td><Link href={`${Z}/hoc-vien/${st.id}`} className="font-semibold">{st.full_name}</Link></td>
                      <td className="text-muted">{cls?.title ?? "—"}</td>
                      {sum.skills.map((s) => <td key={s.key} className="text-right">{cell(s.first, s.last)}</td>)}
                      <td className="text-right">{cell(sum.avgFirst, sum.avgLast)}</td>
                      <td className="num text-right">{st.dupr_current != null ? <>{st.dupr_start != null && st.dupr_start !== st.dupr_current && <span className="text-faint">{st.dupr_start} → </span>}<b>{st.dupr_current}</b></> : <span className="text-faint">—</span>}</td>
                      <td><span className={`pill ${TREND_LABEL[sum.trend][1]}`}>{TREND_LABEL[sum.trend][0]}</span></td>
                      <td className={sum.stale ? "text-warn" : "text-muted"}>{sum.lastAt ? `${dmy(vnDate(sum.lastAt))} · ${sum.count} lần` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="only-m">
              {shown.map(({ st, cls, sum }, i) => (
                <Link key={st.id} href={`${Z}/hoc-vien/${st.id}`} className={`block py-2.5 ${i ? "divide-row" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <b className="truncate">{st.full_name}</b>
                    <span className={`pill ${TREND_LABEL[sum.trend][1]}`}>{TREND_LABEL[sum.trend][0]}</span>
                  </div>
                  <div className="text-[13px] text-faint">
                    {cls?.title ?? "—"} · TB {sum.avgLast ?? "—"}{sum.delta ? ` (${sum.delta > 0 ? "+" : ""}${sum.delta})` : ""}
                    {st.dupr_current != null ? ` · DUPR ${st.dupr_current}` : ""}
                    {sum.lastAt ? ` · chấm ${dmy(vnDate(sum.lastAt))}` : ""}
                  </div>
                </Link>
              ))}
            </div>
          </>
        )}
        <p className="mt-3 text-xs text-faint">Xu hướng so điểm trung bình lần chấm đầu với lần gần nhất (tăng / giảm từ 0,5 điểm). Xanh: tăng · đỏ: giảm. Sắp xếp: tiến bộ nhiều nhất lên đầu.</p>
      </div>
    </>
  );
}
