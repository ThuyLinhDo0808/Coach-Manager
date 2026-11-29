"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { portalError } from "@/lib/portal";
import { revalidateZones } from "@/lib/revalidate";
import { getPortal, requireStudent } from "@/lib/student";
import { serverClient } from "@/lib/supabase/server";

type State = { ok?: boolean; message: string } | null;

/** Học viên báo nghỉ một buổi (database kiểm tra buổi của mình và hạn báo nghỉ). */
export async function reportAbsence(_p: State, f: FormData): Promise<State> {
  await requireStudent();
  const session = String(f.get("session_id") ?? "");
  const note = String(f.get("note") ?? "").trim().slice(0, 300);
  const db = await serverClient();
  const { error } = await db.rpc("report_absence", { p_session: session, p_note: note || null });
  if (error) return { message: portalError(error.message) };
  revalidatePath("/hoc-vien");
  revalidateZones();
  const c = (await getPortal()).find((x) => x.sessions.some((s) => s.id === session));
  const late = c?.sessions.find((s) => s.id === session)?.late;
  return {
    ok: true,
    message: late
      ? "Đã ghi báo muộn. Theo quy định buổi này vẫn tính như vắng; coach sẽ xem lý do của bạn."
      : "Đã báo nghỉ. Coach sẽ thấy trong danh sách buổi học.",
  };
}

export async function cancelAbsence(f: FormData) {
  await requireStudent();
  const db = await serverClient();
  const { error } = await db.rpc("cancel_absence", { p_session: String(f.get("session_id") ?? "") });
  if (error) console.error("cancel_absence", error);
  revalidatePath("/hoc-vien");
  revalidateZones();
}

/** Nhập mã liên kết NZA-XXXX-XXXX trung tâm gửi để gắn tài khoản với hồ sơ học viên. */
export async function redeemLink(_p: State, f: FormData): Promise<State> {
  const me = await requireStudent();
  if (!me.nzUserId) return { message: portalError("not_linked") };
  const code = String(f.get("code") ?? "").trim().toUpperCase();
  if (!/^(NZA)?[0-9A-F]{8}$/.test(code.replace(/[^0-9A-Z]/g, ""))) return { message: "Mã có dạng NZA-XXXX-XXXX." };
  const db = await serverClient();
  const { error } = await db.rpc("redeem_my_link", { p_code: code });
  if (error) return { message: portalError(error.message) };
  revalidatePath("/hoc-vien");
  redirect("/hoc-vien?da-gan=1");
}

export async function studentSignOut() {
  const db = await serverClient();
  await db.auth.signOut();
  redirect("/hoc-vien/dang-nhap");
}
