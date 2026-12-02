import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { setEnrollmentStatus } from "@/app/quan-ly/_actions/teaching";
import { requirePerm } from "@/lib/auth";
import { dong } from "@/lib/money";
import { attendanceOf, sessionsLeft } from "@/lib/teaching";
import { peopleOf, teachingFor } from "@/lib/teaching-data";
import { dmy, vnDate } from "@/lib/time";

export const metadata = { title: "Gói đã mua" };

// Cùng các tab như Danh sách học viên: Đang học · Đã tốt nghiệp · Bảo lưu · Đã nghỉ.
const STATUS = { "dang-hoc": ["Đang học", "warn"], "tot-nghiep": ["Đã tốt nghiệp", "good"], "bao-luu": ["Bảo lưu", "n"], nghi: ["Đã nghỉ", "n"] } as const;
const TABS = ["dang-hoc", "tot-nghiep", "bao-luu", "nghi"] as const;

// Mỗi dòng là một đăng ký học viên × lớp / gói, kèm người chốt (sale nhận 10%).
export default async function GoiDaMuaPage({ searchParams }: { searchParams: Promise<{ tt?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("hoc-vien");
  const t = await teachingFor(session);
  const [enrollments, students, classes, attendance, members] = await Promise.all([t.enrollments(), t.students(), t.classes(), t.attendanceAll(), t.members()]);
  const sessions = await t.sessionsOfClasses([...new Set(enrollments.map((e) => e.class_id))]);
  const classOf = new Map(sessions.map((s) => [s.id, s.class_id]));
  const people = peopleOf(members);
  const tab = (TABS as readonly string[]).includes(sp.tt ?? "") ? (sp.tt as (typeof TABS)[number]) : "dang-hoc";
  const canEdit = session.perms.includes("hoc-vien-sua");
  const Z = session.base;
  const showPrice = session.perms.includes("tai-chinh") || session.perms.includes("hoc-vien-sua");
  const rows = enrollments
    .filter((e) => e.status === tab)
    .map((e) => {
      const used = attendanceOf(e, attendance, (sid) => classOf.get(sid));
      return {
        e,
        student: students.find((s) => s.id === e.student_id),
        cls: classes.find((c) => c.id === e.class_id),
        left: sessionsLeft(e.sessions_total, used),
        closer: people.find((p) => p.id === e.closer_id)?.name ?? null,
      };
    })
    .filter((r) => r.student)
    .sort((a, b) => (a.left ?? 99) - (b.left ?? 99));

  return (
    <>
      <PageHead icon="users" color="violet" title="Gói đã mua" sub={`${enrollments.filter((e) => e.status === "dang-hoc").length} gói đang học`} />
      <div className="seg mb-3.5">
        {TABS.map((k) => (
          <Link key={k} href={`${Z}/hoc-vien/goi?tt=${k}`} className={tab === k ? "on" : ""}>
            {STATUS[k][0]} {enrollments.filter((e) => e.status === k).length}
          </Link>
        ))}
      </div>
      <div className="card">
        {rows.length === 0 && <div className="text-muted">Không có gói nào ở mục này.</div>}
        {rows.map((r, i) => (
          <div key={r.e.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 py-3 ${i ? "divide-row" : ""}`}>
            <Link href={`${Z}/hoc-vien/${r.e.student_id}`} className="min-w-[180px] flex-1">
              <b>{r.student!.full_name}</b>
              <div className="text-[13px] text-faint">
                {[r.cls?.title, r.closer ? `Saler: ${r.closer}` : "chưa có Saler", r.e.graduated_at ? `tốt nghiệp ${dmy(vnDate(r.e.graduated_at))}` : null].filter(Boolean).join(" · ")}
              </div>
            </Link>
            {r.left != null && <span className={`pill ${r.left <= 2 && tab === "dang-hoc" ? "warn" : "n"}`}>Còn {r.left}/{r.e.sessions_total} buổi</span>}
            {showPrice && r.e.price != null && <span className="num w-[110px] text-right font-semibold">{dong(r.e.price)}</span>}
            {canEdit && r.e.status !== "tot-nghiep" ? (
              <form action={setEnrollmentStatus} className="flex items-center gap-1.5">
                <input type="hidden" name="id" value={r.e.id} />
                <select name="status" className="input !h-9 !w-auto" defaultValue={r.e.status} aria-label={`Trạng thái gói của ${r.student!.full_name}`}>
                  <option value="dang-hoc">Đang học</option>
                  <option value="bao-luu">Bảo lưu</option>
                  <option value="nghi">Đã nghỉ</option>
                </select>
                <button className="btn sm">Đổi</button>
              </form>
            ) : (
              <span className={`pill ${STATUS[r.e.status][1]}`}>{STATUS[r.e.status][0]}</span>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
