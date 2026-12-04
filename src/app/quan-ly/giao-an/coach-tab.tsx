import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { CoachPicker, PlanSearchList } from "@/components/coach-plan-list";
import { PlanLessons } from "@/components/plan-readonly";
import { Popup } from "@/components/popup";
import type { CoachPlan, PlanUse } from "@/lib/coach-plans";
import { planItems } from "@/lib/coach-plans";
import { audienceLabel } from "@/lib/course-plans";
import { dmy, vnDate } from "@/lib/time";

type Coach = { id: string; name: string; email: string | null; username: string | null };

/**
 * Tab "Giáo án của coach" (04/12/2026, chủ sản phẩm): Quản lý đào tạo xem toàn bộ giáo án riêng để nắm thông tin (không sửa).
 * Trái chỉ là danh sách coach (tìm theo tên, email, tên đăng nhập — dùng được khi có hàng trăm coach); phải là giáo án của coach
 * đang chọn, có tìm + lọc (một coach có thể có vài chục giáo án); bấm giáo án mở popup xem nội dung từng buổi.
 */
export function CoachPlansTab({ base, coaches, plans, uses, courses, gv, ga }: { base: string; coaches: Coach[]; plans: CoachPlan[]; uses: PlanUse[]; courses: { id: string; title: string }[]; gv?: string; ga?: string }) {
  const items = coaches
    .map((c) => {
      const mine = plans.filter((p) => p.owner_id === c.id);
      return { ...c, plans: mine.length, used: mine.filter((p) => uses.some((u) => u.coach_plan_id === p.id)).length };
    })
    .sort((a, b) => b.plans - a.plans || a.name.localeCompare(b.name, "vi"));
  const coach = items.find((c) => c.id === gv) ?? items.find((c) => c.plans > 0) ?? null;
  const mine = coach ? plans.filter((p) => p.owner_id === coach.id) : [];
  const here = `${base}?tab=coach${coach ? `&gv=${coach.id}` : ""}`;
  const plan = ga ? mine.find((p) => p.id === ga) : undefined;
  const course = (id: string | null) => courses.find((c) => c.id === id)?.title ?? "—";
  const usedIn = plan ? uses.filter((u) => u.coach_plan_id === plan.id) : [];

  return (
    <div className="grid items-start gap-4 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
      <CoachPicker items={items} selected={coach?.id ?? null} hrefOf={`${base}?tab=coach&gv=`} />
      <div className="card min-w-0">
        {coach ? (
          <>
            <div className="mb-4 flex min-w-0 items-center gap-3">
              <Avatar name={coach.name} size={44} soft />
              <div className="min-w-0">
                <h2 className="truncate text-[19px] font-semibold">Giáo án của {coach.name}</h2>
                <p className="truncate text-[13px] text-faint">
                  {[coach.username ? `@${coach.username}` : null, coach.email].filter(Boolean).join(" · ") || "—"} · {coach.plans} giáo án · {coach.used} đang dùng
                </p>
              </div>
            </div>
            <PlanSearchList key={coach.id} items={planItems(mine, uses, courses)} hrefOf={`${here}&ga=`} courses={courses} empty="Coach này chưa có giáo án riêng — các khoá của coach dùng giáo án trung tâm." />
          </>
        ) : (
          <p className="py-8 text-center text-[13.5px] text-faint">Chưa có coach nào tự xây giáo án — mọi khoá đang dùng giáo án trung tâm.</p>
        )}
      </div>
      {plan && coach && (
        <Popup title={plan.title} sub={`Của ${coach.name} · cập nhật ${dmy(vnDate(plan.updated_at), true)}`} closeHref={here} width={720}>
          <span className="pill n mb-3">Chỉ xem — coach tự sửa</span>
          <dl className="mb-4 grid gap-x-6 gap-y-1.5 text-[13.5px] md:grid-cols-2">
            <div><dt className="inline text-faint">Khoá học: </dt><dd className="inline">{course(plan.course_id)}</dd></div>
            <div><dt className="inline text-faint">Số buổi: </dt><dd className="inline">{plan.lessons.length} buổi · {plan.minutes} phút</dd></div>
            <div><dt className="inline text-faint">Đối tượng: </dt><dd className="inline">{audienceLabel(plan.audience)}</dd></div>
            <div>
              <dt className="inline text-faint">Đang dùng cho: </dt>
              <dd className="inline">
                {usedIn.length
                  ? usedIn.map((u, i) => (
                      <span key={u.id}>
                        {i > 0 && ", "}
                        <Link href={`${base.replace(/\/giao-an$/, "")}/khoa-hoc/${u.id}`} className="font-semibold underline">{u.title}</Link>
                      </span>
                    ))
                  : "—"}
              </dd>
            </div>
            {plan.note && <div className="md:col-span-2"><dt className="inline text-faint">Ghi chú: </dt><dd className="inline">{plan.note}</dd></div>}
          </dl>
          <div className="max-h-[55vh] overflow-y-auto">
            <PlanLessons lessons={plan.lessons} />
          </div>
        </Popup>
      )}
    </div>
  );
}
