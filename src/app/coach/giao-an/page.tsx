import Link from "next/link";
import { deleteCoachPlan } from "@/app/quan-ly/_actions/coach-plans";
import { PageHead } from "@/components/admin-shell";
import { CoachPlanEditor } from "@/components/coach-plan-editor";
import { PlanSearchList } from "@/components/coach-plan-list";
import { Icon } from "@/components/icon";
import { Popup } from "@/components/popup";
import { requirePerm } from "@/lib/auth";
import { getCoachPlans, planItems } from "@/lib/coach-plans";
import { planLabel, sortPlans, type CoursePlan } from "@/lib/course-plans";
import { getCourseOptions } from "@/lib/settings-data";
import { serverClient } from "@/lib/supabase/server";

export const metadata = { title: "Giáo án của tôi" };

/**
 * Khu Coach › Giáo án của tôi (04/12/2026, chủ sản phẩm): coach hợp tác tự xây giáo án cho học viên của mình.
 * Trái: danh sách có tìm + lọc; phải: soạn giáo án. "Chép từ giáo án trung tâm" mở popup chọn giáo án trung tâm làm điểm bắt đầu.
 * Quản lý đào tạo xem (không sửa) và chọn giáo án này cho khoá coach dạy chính; coach rời trung tâm thì giáo án đi theo.
 */
export default async function GiaoAnCuaToi({ searchParams }: { searchParams: Promise<{ id?: string; moi?: string; tu?: string; chep?: string; ok?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("giao-an-rieng");
  const Z = session.base;
  const [{ ok, plans, uses }, courses] = await Promise.all([getCoachPlans(session.coach.id, session.userId), getCourseOptions(session.coach.id)]);
  const db = await serverClient();
  const { data: cp } = await db.from("course_plans").select("id, course_id, sessions, minutes, audience, note, lessons").eq("coach_id", session.coach.id);
  const center = sortPlans((cp ?? []) as CoursePlan[]);

  const from = sp.tu ? center.find((p) => p.id === sp.tu) : undefined;
  const isNew = sp.moi === "1" || Boolean(from);
  const plan = isNew ? null : (plans.find((p) => p.id === sp.id) ?? plans[0] ?? null);
  const courseTitle = (id: string | null) => courses.find((c) => c.id === id)?.title ?? "";
  const draft = from
    ? { title: `${courseTitle(from.course_id)} (bản của tôi)`, course_id: from.course_id, minutes: from.minutes, audience: from.audience, note: null, lessons: from.lessons }
    : plan;
  const usedIn = plan ? uses.filter((u) => u.coach_plan_id === plan.id).map((u) => u.title) : [];
  const here = `${Z}/giao-an${plan ? `?id=${plan.id}` : isNew ? "?moi=1" : ""}`;

  return (
    <>
      <PageHead icon="file" color="indigo" title="Giáo án của tôi" sub="Giáo án bạn tự xây dựng cho học viên của mình">
        {plans.length > 0 && center.length > 0 && (
          <Link href={`${here}${here.includes("?") ? "&" : "?"}chep=1`} scroll={false} className="btn">
            Chép từ giáo án trung tâm
          </Link>
        )}
        {plans.length > 0 && (
          <Link href={`${Z}/giao-an?moi=1`} className="btn primary">
            + Giáo án mới
          </Link>
        )}
      </PageHead>
      {!ok && <div className="err mb-4">Database chưa có bảng giáo án riêng — cần chạy migration 20261231000000_coach_plans.sql.</div>}
      {plans.length === 0 && !isNew ? (
        <div className="grid place-items-center rounded-[24px] border border-dashed border-[var(--color-line)] px-6 py-14 text-center">
          <span className="ricon mb-3" aria-hidden="true">
            <Icon name="file" size={20} />
          </span>
          <h2 className="text-[19px] font-semibold">Chưa có giáo án nào</h2>
          <p className="mt-1 max-w-[440px] text-[14px] text-muted">Tự xây lộ trình cho học viên của bạn. Quản lý đào tạo xem được và chọn cho khoá bạn dạy chính.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {center.length > 0 && (
              <Link href={`${Z}/giao-an?chep=1`} scroll={false} className="btn">
                Chép từ giáo án trung tâm
              </Link>
            )}
            <Link href={`${Z}/giao-an?moi=1`} className="btn primary">
              + Giáo án mới
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-5 md:grid-cols-[minmax(0,330px)_minmax(0,1fr)]">
          <div className="gpanel !gap-3">
            <h2 className="text-[17px] font-semibold">
              Giáo án <span className="num font-normal text-faint">· {plans.length}</span>
            </h2>
            <PlanSearchList
              items={planItems(plans, uses, courses)}
              selected={isNew ? null : plan?.id}
              hrefOf={`${Z}/giao-an?id=`}
              courses={courses}
              grey
              empty="Chưa có giáo án nào — đang soạn giáo án mới."
            />
          </div>
          <div className="grid min-w-0 gap-3">
            <CoachPlanEditor key={plan?.id ?? `moi-${from?.id ?? ""}`} plan={draft} courses={courses} usedIn={usedIn} saved={sp.ok === "1"} />
            {plan && (
              <form action={deleteCoachPlan} className="flex justify-end">
                <input type="hidden" name="id" value={plan.id} />
                <button className="btn sm text-bad" title={usedIn.length ? "Khoá đang dùng sẽ quay về giáo án trung tâm" : undefined}>Xoá giáo án</button>
              </form>
            )}
          </div>
        </div>
      )}
      {sp.chep === "1" && (
        <Popup title="Chép từ giáo án trung tâm" sub="Chọn giáo án làm điểm bắt đầu — bản chép là của bạn, sửa thoải mái." closeHref={here}>
          <div className="grid max-h-[60vh] gap-1 overflow-y-auto">
            {courses
              .filter((c) => center.some((p) => p.course_id === c.id))
              .map((c) => (
                <div key={c.id} className="pb-2">
                  <p className="px-2 pb-1 pt-2 text-[12.5px] font-semibold text-faint">{c.title}</p>
                  {center
                    .filter((p) => p.course_id === c.id)
                    .map((p) => (
                      <Link key={p.id} href={`${Z}/giao-an?tu=${p.id}`} className="block rounded-[12px] px-3 py-2.5 hover:bg-[var(--color-hover)]">
                        <b className="block text-[14px] font-medium">{planLabel(p)}</b>
                        <span className="block truncate text-[12.5px] text-faint">{p.lessons.slice(0, 3).map((l) => l.content).filter(Boolean).join(" · ") || "Chưa có nội dung"}</span>
                      </Link>
                    ))}
                </div>
              ))}
          </div>
        </Popup>
      )}
    </>
  );
}
