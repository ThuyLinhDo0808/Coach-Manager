"use server";

import { redirect } from "next/navigation";
import { requirePerm } from "@/lib/auth";
import { PLAN_AUDIENCES, PLAN_MINUTES, type Lesson } from "@/lib/course-plans";
import { revalidateZones } from "@/lib/revalidate";
import { serverClient } from "@/lib/supabase/server";

export type PlanFormState = { message: string } | null;

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const MIGRATION = "Database chưa có bảng giáo án riêng — cần chạy migration 20261231000000_coach_plans.sql.";

/** Coach lưu giáo án riêng của mình (khu Coach › Giáo án của tôi). RLS chỉ cho sửa giáo án do chính mình tạo. */
export async function saveCoachPlan(_p: PlanFormState, f: FormData): Promise<PlanFormState> {
  const session = await requirePerm("giao-an-rieng");
  const db = await serverClient();
  const id = str(f, "id", 40) || null;
  const title = str(f, "title", 120);
  if (title.length < 2) return { message: "Đặt tên giáo án (ít nhất 2 ký tự)." };
  const minutes = Number(str(f, "minutes"));
  const audience = str(f, "audience");
  let lessons: Lesson[] = [];
  try {
    const raw = JSON.parse(str(f, "lessons_json", 60000) || "[]") as unknown;
    lessons = (Array.isArray(raw) ? raw : []).slice(0, 60).map((l) => ({
      title: String((l as Lesson)?.title ?? "").trim().slice(0, 60),
      content: String((l as Lesson)?.content ?? "").trim().slice(0, 500),
    }));
  } catch {
    return { message: "Nội dung các buổi chưa đúng, bạn thử lại nhé." };
  }
  if (!lessons.length) return { message: "Giáo án cần ít nhất 1 buổi." };
  const row = {
    title,
    course_id: str(f, "course_id", 40) || null,
    minutes: PLAN_MINUTES.includes(minutes) ? minutes : 90,
    audience: PLAN_AUDIENCES.some((a) => a.value === audience) ? audience : "moi",
    note: str(f, "note", 300) || null,
    lessons,
  };
  const res = id
    ? await db.from("coach_plans").update(row).eq("id", id).eq("owner_id", session.userId).select("id").maybeSingle()
    : await db.from("coach_plans").insert({ ...row, coach_id: session.coach.id, owner_id: session.userId }).select("id").single();
  if (res.error) {
    console.error("saveCoachPlan", res.error);
    return { message: /coach_plans/.test(res.error.message ?? "") ? MIGRATION : "Chưa lưu được giáo án, bạn thử lại nhé." };
  }
  if (!res.data) return { message: "Không tìm thấy giáo án này." };
  // Khoá đang dùng giáo án này: các buổi chưa dạy lấy nội dung mới.
  if (id) await db.rpc("refresh_coach_plan_topics", { p_plan: id });
  revalidateZones();
  redirect(`${session.base}/giao-an?id=${res.data.id}&ok=1`);
}

/** Coach xoá giáo án riêng: khoá đang dùng tự quay về giáo án trung tâm (trigger trong database). */
export async function deleteCoachPlan(f: FormData) {
  const session = await requirePerm("giao-an-rieng");
  const db = await serverClient();
  const { error } = await db.from("coach_plans").delete().eq("id", str(f, "id", 40)).eq("owner_id", session.userId);
  if (error) throw error;
  revalidateZones();
  redirect(`${session.base}/giao-an`);
}
