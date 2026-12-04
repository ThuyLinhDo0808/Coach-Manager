import type { PlanGroup, PlanOption } from "@/components/plan-picker";

/** Giáo án chọn được cho khoá: giáo án trung tâm (phiên bản theo khoá học) + giáo án riêng của coach. */
export type PlanChoices = {
  center: { id: string; course_id: string; label: string; sessions: number; minutes: number }[];
  coach: { id: string; owner_id: string; title: string; sessions: number; minutes: number; course_id: string | null }[];
};

/** Giá trị "Giáo án cá nhân hoá": khoá không theo giáo án, buổi chỉ có ngày giờ (20270102000000_class_plan_free.sql). */
export const FREE_PLAN = "free:";
export const FREE_OPTION: PlanOption = { value: FREE_PLAN, label: "Giáo án cá nhân hoá", sub: "Buổi học chỉ có ngày giờ — nội dung do coach chủ động" };

/**
 * Lựa chọn giáo án của khoá (04/12/2026, chủ sản phẩm): chỉ hiện giáo án đúng khoá học, thời lượng và số buổi của khoá
 * (PlanPicker lọc theo `fit`); giáo án riêng chỉ của coach chính đang chọn (`when`); luôn có "Giáo án cá nhân hoá".
 * `courseKey` đổi mã khoá học sang giá trị so với ô Khoá học của form (form Tạo khoá học so theo tên khoá học).
 */
export function planGroups(plans: PlanChoices, coaches: { id: string; name: string }[], courseKey: (courseId: string) => string | null = (id) => id): PlanGroup[] {
  const groups: PlanGroup[] = [
    {
      label: "Giáo án trung tâm",
      options: plans.center.flatMap((p) => {
        const course = courseKey(p.course_id);
        return course ? [{ value: `center:${p.id}`, label: `Giáo án trung tâm · ${p.label}`, fit: { course, minutes: p.minutes, sessions: p.sessions } }] : [];
      }),
    },
  ];
  for (const c of coaches) {
    const mine = plans.coach.filter((p) => p.owner_id === c.id);
    if (mine.length)
      groups.push({
        label: `Giáo án riêng của ${c.name}`,
        options: mine.map((p) => ({
          value: `coach:${p.id}`,
          label: p.title,
          sub: `${p.sessions} buổi · ${p.minutes} phút`,
          when: { main_coach_id: c.id },
          fit: { course: p.course_id ? (courseKey(p.course_id) ?? "?") : null, minutes: p.minutes, sessions: p.sessions },
        })),
      });
  }
  groups.push({ label: "Không theo giáo án", options: [FREE_OPTION] });
  return groups;
}
