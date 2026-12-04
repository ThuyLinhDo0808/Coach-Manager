// Giáo án nhiều phiên bản của một khoá học (20261223000000_course_plans.sql): số buổi × thời lượng × đối tượng.
export type Lesson = { title: string; content: string };
export type CoursePlan = {
  id: string;
  course_id: string;
  sessions: number;
  minutes: number;
  audience: PlanAudience;
  note: string | null;
  lessons: Lesson[];
};

export const PLAN_SESSIONS = [10, 20, 30];
export const PLAN_MINUTES = [120, 90, 60];
// Đối tượng của giáo án: chỉ còn 2 lựa chọn (04/12/2026, chủ sản phẩm). Hai mã cũ chỉ để đọc giáo án đã lưu.
const OLD_AUDIENCES = [
  { value: "the-thao", label: "Đã chơi thể thao" },
  { value: "khac", label: "Nhóm khác" },
] as const;
export const PLAN_AUDIENCES = [
  { value: "moi", label: "Chưa chơi thể thao" },
  { value: "nang-khieu", label: "Có năng khiếu thể thao" },
] as const;
export type PlanAudience = (typeof PLAN_AUDIENCES)[number]["value"] | (typeof OLD_AUDIENCES)[number]["value"];
export const audienceLabel = (v: string) => [...PLAN_AUDIENCES, ...OLD_AUDIENCES].find((a) => a.value === v)?.label ?? v;

/** "10 buổi · 120 phút · Chưa chơi thể thao" */
export const planLabel = (p: Pick<CoursePlan, "sessions" | "minutes" | "audience">) => `${p.sessions} buổi · ${p.minutes} phút · ${audienceLabel(p.audience)}`;

/** Sắp: số buổi tăng dần, 120 → 90 → 60 phút, đối tượng theo thứ tự danh sách. */
export function sortPlans<T extends { sessions: number; minutes: number; audience: string }>(list: T[]): T[] {
  const order: string[] = [...PLAN_AUDIENCES, ...OLD_AUDIENCES].map((x) => x.value);
  const ai = (a: string) => order.indexOf(a);
  return [...list].sort((a, b) => a.sessions - b.sessions || b.minutes - a.minutes || ai(a.audience) - ai(b.audience));
}

/** Đủ số buổi: cắt bớt hoặc thêm dòng trống "Buổi n". */
export function fitLessons(lessons: Lesson[], n: number): Lesson[] {
  const out = lessons.slice(0, n).map((l) => ({ title: l.title ?? "", content: l.content ?? "" }));
  for (let i = out.length; i < n; i++) out.push({ title: `Buổi ${i + 1}`, content: "" });
  return out;
}

/** Giáo án hợp nhất khi mở lớp: đúng số buổi + thời lượng, ưu tiên học viên mới; không có thì gần nhất cùng thời lượng. */
export function pickPlan<T extends { sessions: number; minutes: number; audience: string }>(plans: T[], sessions: number, minutes: number): T | null {
  const same = plans.filter((p) => p.minutes === minutes);
  const pool = same.length ? same : plans;
  if (!pool.length) return null;
  return sortPlans(pool).sort((a, b) => Math.abs(a.sessions - sessions) - Math.abs(b.sessions - sessions) || Number(b.audience === "moi") - Number(a.audience === "moi"))[0];
}
