import Link from "next/link";
import { createPlan, deletePlan } from "@/app/quan-ly/cai-dat/actions";
import { PageHead } from "@/components/admin-shell";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { CurriculumEditor } from "@/components/curriculum-editor";
import { Icon } from "@/components/icon";
import { audienceLabel, PLAN_AUDIENCES, PLAN_MINUTES, PLAN_SESSIONS, planLabel, sortPlans, type CoursePlan } from "@/lib/course-plans";
import { requireOwner } from "@/lib/owner";
import { getCourseTemplates } from "@/lib/settings-data";
import { serverClient } from "@/lib/supabase/server";

export const metadata = { title: "Giáo án" };

const ERRORS: Record<string, string> = {
  trung: "Khoá này đã có giáo án cùng số buổi, thời lượng và đối tượng.",
  "thong-tin": "Chọn số buổi (1–60), thời lượng và đối tượng.",
  luu: "Chưa tạo được giáo án — kiểm tra đã chạy migration 20261223000000_course_plans.sql chưa.",
};

/**
 * Đào tạo › Giáo án (03/12/2026): mỗi khoá học có nhiều giáo án — 10 / 20 / 30 buổi (nội dung khác nhau), thời lượng
 * 120 phút (gốc) hoặc 60 / 90 phút (ít nội dung hơn), theo đối tượng (giáo án mẫu: chưa chơi thể thao).
 */
export default async function GiaoAnPage({ searchParams }: { searchParams: Promise<{ id?: string; p?: string; loi?: string }> }) {
  const sp = await searchParams;
  const session = await requireOwner();
  const Z = session.base;
  const courses = await getCourseTemplates(session.coach.id);
  const course = courses.find((c) => c.id === sp.id) ?? courses[0] ?? null;
  const db = await serverClient();
  const { data, error } = await db.from("course_plans").select("id, course_id, sessions, minutes, audience, note, lessons").eq("coach_id", session.coach.id);
  const all = (error ? [] : (data ?? [])) as CoursePlan[];
  const plans = sortPlans(all.filter((p) => p.course_id === course?.id));
  const adding = sp.p === "moi" || (course != null && plans.length === 0);
  const plan = adding ? null : (plans.find((p) => p.id === sp.p) ?? plans[0] ?? null);
  const href = (q: Record<string, string>) => `${Z}/giao-an?${new URLSearchParams({ ...(course ? { id: course.id } : {}), ...q })}`;

  return (
    <>
      <PageHead icon="file" color="indigo" title="Giáo án" sub="Mỗi khoá học có giáo án theo số buổi, thời lượng mỗi buổi và đối tượng học viên">
        <Link href={`${Z}/cai-dat/mau-khoa`} className="btn">
          <Icon name="book" /> Khoá học
        </Link>
      </PageHead>
      {error && <div className="err mb-4">Database chưa có bảng giáo án — cần chạy migration 20261223000000_course_plans.sql.</div>}
      {courses.length === 0 ? (
        <div className="card text-muted">
          Chưa có khoá học nào. Tạo khoá học ở{" "}
          <Link href={`${Z}/cai-dat/mau-khoa`} className="font-semibold text-ink underline">
            Đào tạo › Khoá học
          </Link>
          .
        </div>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,300px)_minmax(0,1fr)]">
          <div className="card">
            <h2 className="h2">Khoá học</h2>
            {courses.map((c) => {
              const n = all.filter((p) => p.course_id === c.id).length;
              return (
                <Link
                  key={c.id}
                  href={`${Z}/giao-an?id=${c.id}`}
                  scroll={false}
                  className={`flex items-center justify-between gap-2.5 rounded-[14px] px-2.5 py-[11px] ${course?.id === c.id ? "bg-[var(--color-soft)]" : "hover:bg-page"}`}
                >
                  <b className="min-w-0 truncate">{c.title}</b>
                  <span className={`pill ${n ? "n" : "warn"}`}>{n ? `${n} giáo án` : "Chưa có"}</span>
                </Link>
              );
            })}
          </div>

          <div className="grid min-w-0 gap-4">
            {course && (
              <section className="card">
                <h2 className="h2">
                  <span>
                    Giáo án · {course.title}
                    <span className="sub mt-0.5 block font-normal">Giáo án mẫu: chưa chơi thể thao, 120 phút. Học 60 / 90 phút thì nội dung ít hơn.</span>
                  </span>
                  <Link href={href({ p: "moi" })} className="btn sm primary" scroll={false}>
                    <Icon name="plus" size={14} /> Tạo giáo án
                  </Link>
                </h2>
                {plans.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {plans.map((p) => (
                      <Link key={p.id} href={href({ p: p.id })} scroll={false} className={`chip ${plan?.id === p.id ? "on" : ""}`}>
                        {p.sessions} buổi · {p.minutes}′ · {audienceLabel(p.audience)}
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            )}

            {course && adding && (
              <form action={createPlan} className="card grid gap-3.5">
                <h2 className="h2 mb-0">Tạo giáo án mới · {course.title}</h2>
                {sp.loi && ERRORS[sp.loi] && <div className="err">{ERRORS[sp.loi]}</div>}
                <input type="hidden" name="course_id" value={course.id} />
                <div className="grid gap-3.5 md:grid-cols-4">
                  <div className="field">
                    <label htmlFor="pl_s">Số buổi</label>
                    <select id="pl_s" name="sessions" className="input" defaultValue="10">
                      {PLAN_SESSIONS.map((n) => (
                        <option key={n} value={n}>
                          {n} buổi
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="pl_so">Hoặc số buổi khác</label>
                    <input id="pl_so" name="sessions_other" inputMode="numeric" maxLength={2} className="input" placeholder="Ví dụ 8" />
                  </div>
                  <div className="field">
                    <label htmlFor="pl_m">Thời lượng mỗi buổi</label>
                    <select id="pl_m" name="minutes" className="input" defaultValue="120">
                      {PLAN_MINUTES.map((m) => (
                        <option key={m} value={m}>
                          {m} phút{m === 120 ? " (gốc)" : ""}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="pl_a">Đối tượng</label>
                    <select id="pl_a" name="audience" className="input" defaultValue="moi">
                      {PLAN_AUDIENCES.map((a) => (
                        <option key={a.value} value={a.value}>
                          {a.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {plans.length > 0 && (
                  <div className="field">
                    <label htmlFor="pl_c">Chép nội dung từ</label>
                    <select id="pl_c" name="copy_from" className="input" defaultValue={plans[0].id}>
                      <option value="">Không chép — giáo án trống</option>
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {planLabel(p)}
                        </option>
                      ))}
                    </select>
                    <span className="text-[12px] text-faint">Ví dụ làm giáo án 90 phút: chép giáo án 120 phút rồi rút bớt nội dung từng buổi.</span>
                  </div>
                )}
                <div className="flex justify-end gap-2">
                  {plans.length > 0 && (
                    <Link href={href({})} className="btn ghost" scroll={false}>
                      Huỷ
                    </Link>
                  )}
                  <button className="btn primary">Tạo giáo án</button>
                </div>
              </form>
            )}

            {plan && (
              <CurriculumEditor key={plan.id} id={plan.id} title={planLabel(plan)} curriculum={plan.lessons} note={plan.note} />
            )}
            {plan && (
              <form action={deletePlan} className="flex justify-end">
                <input type="hidden" name="id" value={plan.id} />
                <ConfirmSubmit message={`Xoá giáo án ${planLabel(plan)} của ${course?.title}?`}>Xoá giáo án này</ConfirmSubmit>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
