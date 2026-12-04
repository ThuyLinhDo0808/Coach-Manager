"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { planSchema, sortRows } from "@/lib/admission-plans";
import { requireOwner } from "@/lib/owner";
import type { FormState } from "@/lib/settings-types";
import { serverClient } from "@/lib/supabase/server";

const BASE = "/quan-ly/lich-tuyen-sinh";
function failed(what: string, error: unknown): FormState {
  console.error(what, error);
  return { ok: false, message: "Chưa lưu được. Bạn đã chạy migration lịch tuyển sinh chưa?" };
}

/** Lưu bài tuyển sinh. Công tắc "Đang tuyển sinh": bật = status "da-dang" (hiện ở mục Tuyển sinh của academy.nexuszone.vn), tắt = "nhap". */
export async function savePlan(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = planSchema.safeParse(payload);
  if (!parsed.success) {
    // Lỗi dòng lịch giữ cả vị trí ("rows.2.end") để form tô đúng ô.
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[i.path.join(".") || "_"] ??= i.message;
    return { ok: false, message: "Một vài ô chưa đúng, bạn xem lại nhé.", errors };
  }
  const { id, ...plan } = parsed.data;
  const row = { ...plan, rows: sortRows(plan.rows) };
  const supabase = await serverClient();
  const now = new Date().toISOString();
  const msg = plan.status === "da-dang" ? "Đã lưu — đang tuyển sinh" : "Đã lưu — không hiện trên Academy";

  if (id) {
    const { data: cur, error: readError } = await supabase.from("admission_plans").select("published_at").eq("id", id).eq("coach_id", session.coach.id).maybeSingle();
    if (readError || !cur) return failed("savePlan: đọc", readError);
    const published_at = cur.published_at ?? (plan.status === "da-dang" ? now : null);
    const { data, error } = await supabase.from("admission_plans").update({ ...row, published_at }).eq("id", id).eq("coach_id", session.coach.id).select("id");
    if (error || !data.length) return failed("savePlan", error);
    revalidatePath(BASE);
    return { ok: true, message: msg };
  }
  const { data, error } = await supabase
    .from("admission_plans")
    .insert({ ...row, coach_id: session.coach.id, published_at: plan.status === "da-dang" ? now : null })
    .select("id")
    .single();
  if (error) return failed("savePlan", error);
  revalidatePath(BASE);
  redirect(`${BASE}?id=${data.id}`);
}

export async function deletePlan(form: FormData) {
  const session = await requireOwner();
  const supabase = await serverClient();
  const { error } = await supabase.from("admission_plans").delete().eq("id", String(form.get("id"))).eq("coach_id", session.coach.id);
  if (error) throw error;
  revalidatePath(BASE);
  redirect(BASE);
}
