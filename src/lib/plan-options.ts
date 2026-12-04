import type { PlanGroup } from "@/components/plan-picker";

/** Giáo án chọn được cho khoá: giáo án trung tâm (phiên bản theo khoá học) + giáo án riêng của coach. */
export type PlanChoices = {
  center: { id: string; course_id: string; label: string }[];
  coach: { id: string; owner_id: string; title: string; sessions: number; minutes: number }[];
};

/** Lựa chọn giáo án của khoá: giáo án trung tâm của khoá học + giáo án riêng của từng coach (chỉ hiện của coach chính đang chọn). */
export function planGroups(plans: PlanChoices, coaches: { id: string; name: string }[], courseId: string | null | undefined): PlanGroup[] {
  const groups: PlanGroup[] = [
    {
      label: "Giáo án trung tâm",
      options: [
        { value: "center:", label: "Giáo án trung tâm · tự chọn theo số buổi", sub: "Đúng số buổi và thời lượng của khoá" },
        ...plans.center.filter((p) => p.course_id === courseId).map((p) => ({ value: `center:${p.id}`, label: `Giáo án trung tâm · ${p.label}` })),
      ],
    },
  ];
  for (const c of coaches) {
    const mine = plans.coach.filter((p) => p.owner_id === c.id);
    if (mine.length)
      groups.push({
        label: `Giáo án riêng của ${c.name}`,
        options: mine.map((p) => ({ value: `coach:${p.id}`, label: p.title, sub: `${p.sessions} buổi · ${p.minutes} phút`, when: { main_coach_id: c.id } })),
      });
  }
  return groups;
}

