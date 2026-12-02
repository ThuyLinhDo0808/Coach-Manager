"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";

type State = { ok?: boolean; message: string } | null;

/** Thành viên đội ngũ tự điền ngày sinh (hiện ở thẻ Sinh nhật trang Tổng quan). */
export async function saveMyBirthDate(_p: State, f: FormData): Promise<State> {
  const session = await requireSession();
  const v = String(f.get("birth_date") ?? "").trim();
  const db = await serverClient();
  const { error } = await db.rpc("set_my_birth_date", { p_coach: session.coach.id, p_date: v || null });
  if (error) return { message: error.message.includes("bad_date") ? "Ngày sinh không hợp lệ." : "Chưa lưu được, thử lại sau." };
  revalidatePath("/quan-ly", "layout");
  revalidatePath("/coach", "layout");
  return { ok: true, message: "Đã lưu ngày sinh." };
}
