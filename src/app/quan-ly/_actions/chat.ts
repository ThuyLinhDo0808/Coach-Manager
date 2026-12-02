"use server";

import { revalidatePath } from "next/cache";
import { requirePerm } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";

type State = { ok?: boolean; message: string } | null;

/** Đội ngũ trả lời học viên trong một cuộc trò chuyện (quyền kiểm tra trong send_message). */
export async function staffSend(_p: State, f: FormData): Promise<State> {
  await requirePerm("tin-nhan");
  const db = await serverClient();
  const { error } = await db.rpc("send_message", { p_thread: String(f.get("thread") ?? ""), p_body: String(f.get("body") ?? "") });
  if (error) {
    const m = error.message;
    return {
      message: m.includes("rate_limited")
        ? "Gửi hơi nhanh, đợi một chút rồi gửi lại."
        : m.includes("empty_message")
          ? "Chưa nhập nội dung."
          : m.includes("forbidden") || m.includes("not_allowed")
            ? "Bạn không trả lời được cuộc trò chuyện này."
            : "Chưa gửi được, thử lại sau.",
    };
  }
  revalidatePath("/quan-ly/tin-nhan");
  revalidatePath("/coach/tin-nhan");
  return { ok: true, message: "" };
}
