"use server";

import { revalidatePath } from "next/cache";
import { hasSupabase } from "@/lib/env";
import { publicClient } from "@/lib/supabase/public";

export type PayState = { ok?: boolean; message: string } | null;

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/heic", "application/pdf"];

/**
 * Học viên báo đã chuyển khoản, kèm ảnh chuyển khoản (bắt buộc khi trung tâm bật "phải gửi ảnh").
 * Ảnh vào kho riêng tư chung-tu/<trung tâm>/offer/<mã link>/…; database chỉ cho tải khi offer còn mở.
 */
export async function reportPaid(_p: PayState, f: FormData): Promise<PayState> {
  const token = String(f.get("token") ?? "");
  const coachId = String(f.get("coach_id") ?? "");
  if (!hasSupabase || !/^[0-9a-f-]{36}$/.test(token) || !/^[0-9a-f-]{36}$/.test(coachId)) return { message: "Link thanh toán không hợp lệ." };
  const db = publicClient();

  let proof: string | null = null;
  const file = f.get("proof");
  if (file instanceof File && file.size > 0) {
    if (file.size > 4 * 1024 * 1024) return { message: "Ảnh tối đa 4 MB. Bạn chụp màn hình lại hoặc chọn ảnh nhỏ hơn." };
    if (!TYPES.includes(file.type)) return { message: "Chỉ nhận ảnh JPG, PNG, WEBP, HEIC hoặc PDF." };
    const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "jpg";
    proof = `${coachId}/offer/${token}/${crypto.randomUUID()}.${ext}`;
    const { error } = await db.storage.from("chung-tu").upload(proof, file, { contentType: file.type });
    if (error) {
      console.error("reportPaid upload", error);
      return { message: "Chưa tải được ảnh lên, bạn thử lại nhé." };
    }
  }

  const { data, error } = await db.rpc("report_offer_paid", { p_token: token, p_proof: proof });
  if (error) {
    if (error.message.includes("proof_required")) return { message: "Bạn đính kèm ảnh chuyển khoản (chụp màn hình app ngân hàng) rồi bấm lại nhé." };
    console.error("report_offer_paid", error);
    return { message: "Chưa gửi được, bạn thử lại sau ít phút." };
  }
  if (!data) return { message: "Ưu đãi này đã hết hạn, đã huỷ hoặc trung tâm đã xác nhận xong. Bạn tải lại trang để xem trạng thái mới nhất, hoặc liên hệ trung tâm." };
  revalidatePath(`/thanh-toan/${token}`);
  return { ok: true, message: "Đã gửi. Trung tâm sẽ kiểm tra và xác nhận sớm." };
}
