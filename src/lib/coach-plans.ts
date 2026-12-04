import { planLabel, sortPlans, type CoursePlan, type Lesson } from "@/lib/course-plans";
import type { PlanChoices } from "@/lib/plan-options";
import { serverClient } from "@/lib/supabase/server";
import { dmy, vnDate } from "@/lib/time";

// Giáo án riêng của coach (20261231000000_coach_plans.sql): coach tự viết, Quản lý đào tạo xem và chọn cho khoá coach đó dạy chính.
export type CoachPlan = {
  id: string;
  owner_id: string;
  title: string;
  course_id: string | null;
  minutes: number;
  audience: string;
  note: string | null;
  lessons: Lesson[];
  updated_at: string;
};
/** Khoá (lớp) đang dùng một giáo án riêng. */
export type PlanUse = { id: string; title: string; coach_plan_id: string };

/**
 * Giáo án riêng đọc được theo phiên (RLS: coach thấy của mình, Quản lý đào tạo thấy cả trung tâm) + các khoá đang dùng.
 * `ok = false` khi database chưa chạy migration giáo án riêng.
 */
export async function getCoachPlans(coachId: string, ownerId?: string): Promise<{ ok: boolean; plans: CoachPlan[]; uses: PlanUse[] }> {
  const db = await serverClient();
  let q = db.from("coach_plans").select("id, owner_id, title, course_id, minutes, audience, note, lessons, updated_at").eq("coach_id", coachId);
  if (ownerId) q = q.eq("owner_id", ownerId);
  const { data, error } = await q.order("updated_at", { ascending: false });
  if (error) return { ok: false, plans: [], uses: [] };
  const plans = (data ?? []) as CoachPlan[];
  if (!plans.length) return { ok: true, plans, uses: [] };
  const { data: cls } = await db
    .from("classes")
    .select("id, title, coach_plan_id, status")
    .eq("coach_id", coachId)
    .not("coach_plan_id", "is", null)
    .in("status", ["sap-dien-ra", "dang-dien-ra"]);
  return { ok: true, plans, uses: ((cls ?? []) as (PlanUse & { status: string })[]).map(({ id, title, coach_plan_id }) => ({ id, title, coach_plan_id })) };
}

/** Giá trị ô chọn giáo án của khoá: "center:" (tự chọn), "center:<id>", "coach:<id>", "free:" (giáo án cá nhân hoá). */
export function parsePlanChoice(v: string): { course: string | null; coach: string | null; free?: boolean } | null {
  if (v === "free:") return { course: null, coach: null, free: true };
  const m = /^(center|coach):([0-9a-f-]{36})?$/.exec(v);
  if (!m) return null;
  return m[1] === "coach" ? (m[2] ? { course: null, coach: m[2] } : null) : { course: m[2] ?? null, coach: null };
}

/** Hàng cho danh sách có tìm / lọc (PlanSearchList). */
export function planItems(plans: CoachPlan[], uses: PlanUse[], courses: { id: string; title: string }[]) {
  return plans.map((p) => ({
    id: p.id,
    title: p.title,
    course_id: p.course_id,
    course: courses.find((c) => c.id === p.course_id)?.title ?? null,
    sessions: p.lessons.length,
    minutes: p.minutes,
    used: uses.filter((u) => u.coach_plan_id === p.id).length,
    updated: dmy(vnDate(p.updated_at), true),
  }));
}

/** Giáo án chọn được cho khoá (Thông tin khoá học, Tạo khoá học). Giáo án riêng chỉ đọc được khi người xem là Quản lý đào tạo (RLS). */
export async function getPlanChoices(coachId: string): Promise<PlanChoices> {
  const db = await serverClient();
  const [{ data: cp }, own] = await Promise.all([
    db.from("course_plans").select("id, course_id, sessions, minutes, audience").eq("coach_id", coachId),
    getCoachPlans(coachId),
  ]);
  return {
    center: sortPlans((cp ?? []) as Pick<CoursePlan, "id" | "course_id" | "sessions" | "minutes" | "audience">[]).map((p) => ({ id: p.id, course_id: p.course_id, label: planLabel(p), sessions: p.sessions, minutes: p.minutes })),
    coach: own.plans.map((p) => ({ id: p.id, owner_id: p.owner_id, title: p.title, sessions: p.lessons.length, minutes: p.minutes, course_id: p.course_id })),
  };
}
