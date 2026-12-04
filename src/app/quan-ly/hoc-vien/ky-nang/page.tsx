import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { PrintButton } from "@/components/print-button";
import { requirePerm } from "@/lib/auth";
import { summarizeSkills } from "@/lib/skills";
import { SKILLS } from "@/lib/teaching";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import { COURSE_KINDS } from "@/lib/types";
import { nowMs } from "@/lib/time";

export const metadata = { title: "Tiến độ kỹ năng" };

/**
 * Tiến độ kỹ năng của học viên đang học (chủ sản phẩm, 03/12/2026): tab theo loại khoá học (Cơ bản, Nâng cao, Sửa lỗi…),
 * bảng Học viên · Lớp · từng kỹ năng (điểm gần nhất 1–5 từ nhận xét sau buổi) · Điểm trung bình. Không còn ô thống kê,
 * DUPR, xu hướng. Khu Coach chỉ thấy học viên lớp mình (teachingFor).
 */
export default async function TienDoKyNangPage({ searchParams }: { searchParams: Promise<{ loai?: string; lop?: string; coach?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("hoc-vien");
  const Z = session.base;
  const t = await teachingFor(session);
  const [students, enrollments, classes, members, scores, courses] = await Promise.all([t.students(), t.enrollments(), t.classes(), t.members(), t.feedbackScoresAll(), t.courses()]);
  const sessions = await t.sessionsByIds([...new Set(scores.map((f) => f.session_id))]);
  const startsOf = new Map(sessions.map((s) => [s.id, s.starts_at]));
  const people = peopleOf(members);
  const now = nowMs();
  const kindOfClass = (classId?: string) => {
    const cls = classes.find((c) => c.id === classId);
    return courses.find((c) => c.id === cls?.course_id)?.kind ?? "khac";
  };

  const active = enrollments.filter((e) => e.status === "dang-hoc");
  const base = students
    .filter((st) => st.status === "dang-hoc")
    .map((st) => {
      const enr = active.find((e) => e.student_id === st.id);
      const cls = classes.find((c) => c.id === enr?.class_id);
      const fb = scores
        .filter((f) => f.student_id === st.id && startsOf.has(f.session_id))
        .map((f) => ({ starts_at: startsOf.get(f.session_id)!, scores: f.scores }));
      return { st, cls, kind: kindOfClass(cls?.id), sum: summarizeSkills(fb, now) };
    });
  // Lọc theo mã lớp (04/12/2026, chủ sản phẩm): mọi lớp đang có học viên học, để in / gửi riêng bảng của một lớp cho học viên lớp đó.
  const classOptions = classes
    .filter((c) => c.id === sp.lop || base.some((r) => r.cls?.id === c.id))
    .sort((a, b) => a.title.localeCompare(b.title, "vi"));
  const picked = sp.lop ? classes.find((c) => c.id === sp.lop) : undefined;
  const all = base.filter((r) => (!sp.lop || r.cls?.id === sp.lop) && (!sp.coach || r.cls?.main_coach_id === sp.coach));

  const tabs = [...COURSE_KINDS.map((k) => ({ value: k.value as string, label: k.label })), { value: "khac", label: "Chưa gắn khoá" }]
    .map((k) => ({ ...k, count: all.filter((r) => r.kind === k.value).length }))
    .filter((k) => k.count > 0 || k.value === sp.loai);
  const rows = all
    .filter((r) => !sp.loai || r.kind === sp.loai)
    .sort((a, b) => (b.sum.avgLast ?? -1) - (a.sum.avgLast ?? -1) || a.st.full_name.localeCompare(b.st.full_name, "vi"));

  const q = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const next = { loai: sp.loai, lop: sp.lop, coach: sp.coach, ...patch };
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v);
    const s = p.toString();
    return `${Z}/hoc-vien/ky-nang${s ? `?${s}` : ""}`;
  };
  const coachOptions = withRole(people, "coach", "chu").filter((p) => classes.some((c) => c.main_coach_id === p.id));
  const score = (v: number | null) => (v == null ? <span className="text-faint">—</span> : <span className="num">{String(v).replace(".", ",")}</span>);

  return (
    <>
      <PageHead icon="users" color="violet" title="Tiến độ kỹ năng" sub={`${all.length} học viên đang học · điểm 1–5 gần nhất từ nhận xét sau buổi`} />

      <div className="no-print mb-3 flex flex-wrap items-center gap-2">
        <nav className="seg max-w-full overflow-x-auto" aria-label="Loại khoá học">
          <Link href={q({ loai: undefined })} className={!sp.loai ? "on" : ""}>
            Tất cả <span className="num opacity-70">{all.length}</span>
          </Link>
          {tabs.map((k) => (
            <Link key={k.value} href={q({ loai: k.value })} className={sp.loai === k.value ? "on" : ""}>
              {k.label} <span className="num opacity-70">{k.count}</span>
            </Link>
          ))}
        </nav>
        <form className="ml-auto flex flex-wrap gap-2" action={`${Z}/hoc-vien/ky-nang`}>
          {sp.loai && <input type="hidden" name="loai" value={sp.loai} />}
          <select name="lop" defaultValue={sp.lop ?? ""} className="input" style={{ height: 40, width: "auto" }} aria-label="Mã lớp">
            <option value="">Mọi mã lớp</option>
            {classOptions.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
          {coachOptions.length > 1 && (
            <select name="coach" defaultValue={sp.coach ?? ""} className="input" style={{ height: 40, width: "auto" }} aria-label="Coach">
              <option value="">Mọi coach</option>
              {coachOptions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          )}
          <button className="btn sm navy">Lọc</button>
        </form>
      </div>

      {picked && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[19px] font-semibold">Lớp {picked.title}</h2>
            <p className="text-[13.5px] text-muted">{rows.length} học viên · điểm 1–5 gần nhất từ nhận xét sau buổi</p>
          </div>
          <span className="no-print flex gap-2">
            <Link href={q({ lop: undefined })} className="btn">Bỏ lọc</Link>
            <PrintButton label="In / lưu PDF bảng lớp này" />
          </span>
        </div>
      )}
      <div className="card">
        {rows.length === 0 && <div className="text-muted">Không có học viên nào. Điểm kỹ năng do coach chấm khi nhận xét sau buổi học.</div>}
        {rows.length > 0 && (
          <>
            <div className="hide-m overflow-x-auto">
              <table className="tbl [&_td]:!px-2 [&_th]:!px-2">
                <thead>
                  <tr>
                    <th className="align-bottom">Học viên</th>
                    <th className="align-bottom">Lớp</th>
                    {SKILLS.map(([k, label]) => <th key={k} className="text-right! align-bottom leading-tight !whitespace-normal">{label}</th>)}
                    <th className="text-right! align-bottom leading-tight !whitespace-normal">Điểm trung bình</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ st, cls, sum }) => (
                    <tr key={st.id}>
                      <td className="whitespace-nowrap"><Link href={`${Z}/hoc-vien/${st.id}`} className="font-semibold">{st.full_name}</Link></td>
                      <td className="max-w-[150px] truncate whitespace-nowrap text-muted" title={cls?.title}>{cls?.title ?? "—"}</td>
                      {sum.skills.map((s) => <td key={s.key} className="text-right">{score(s.last)}</td>)}
                      <td className="text-right font-semibold">{score(sum.avgLast)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="only-m">
              {rows.map(({ st, cls, sum }, i) => (
                <Link key={st.id} href={`${Z}/hoc-vien/${st.id}`} className={`block py-2.5 ${i ? "divide-row" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <b className="truncate">{st.full_name}</b>
                    <span className="flex-none text-[14px]">TB <b className="num">{sum.avgLast == null ? "—" : String(sum.avgLast).replace(".", ",")}</b></span>
                  </div>
                  <div className="text-[13px] text-faint">{cls?.title ?? "—"}</div>
                  {sum.skills.some((s) => s.last != null) && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {sum.skills.filter((s) => s.last != null).map((s) => (
                        <span key={s.key} className="chip">{s.label} <b className="num">{s.last}</b></span>
                      ))}
                    </div>
                  )}
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </>
  );
}
