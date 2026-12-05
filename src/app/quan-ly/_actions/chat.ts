"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requirePerm } from "@/lib/auth";
import { getStaffThreads, getTeamThreads, inboxSig } from "@/lib/chat-data";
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

/** "Dấu" hai hộp thư (học viên + nội bộ) — trang Tin nhắn và menu hỏi 3 giây/lần để hiện tin mới không cần F5. */
export async function staffPulse(): Promise<string> {
  const session = await requirePerm("tin-nhan");
  const [rows, team] = await Promise.all([getStaffThreads(session), getTeamThreads(session)]);
  return inboxSig(rows, team);
}

/** Chuyển cuộc trò chuyện sang "Đã xử lý" (done = true) hoặc lại "Mới". */
export async function markThreadDone(id: string, done: boolean): Promise<void> {
  await requirePerm("tin-nhan");
  const db = await serverClient();
  const { error } = await db.rpc("set_thread_done", { p_thread: id, p_done: done });
  if (error) console.error("set_thread_done", error.message);
  revalidatePath("/quan-ly/tin-nhan");
  revalidatePath("/coach/tin-nhan");
}

/** Nút "Đã xong" / "Mở lại" ở đầu khung trò chuyện. */
export async function markThreadDoneForm(f: FormData): Promise<void> {
  await markThreadDone(String(f.get("thread") ?? ""), f.get("done") === "1");
}

// ---------------------------------------------------------------- hộp thư nội bộ
/** Mở (hoặc tạo) cuộc trò chuyện với một đồng nghiệp rồi chuyển tới đó. */
export async function teamStart(f: FormData): Promise<void> {
  const session = await requirePerm("tin-nhan");
  const db = await serverClient();
  const { data, error } = await db.rpc("team_start", { p_coach: session.coach.id, p_user: String(f.get("user") ?? "") });
  if (error) {
    console.error("team_start", error.message);
    redirect(`${session.base}/tin-nhan?hop=noi-bo&loi=1`);
  }
  redirect(`${session.base}/tin-nhan?hop=noi-bo&t=${data}`);
}

/** Gửi tin nội bộ (database chỉ cho hai người trong cuộc trò chuyện). */
export async function teamSend(_p: State, f: FormData): Promise<State> {
  await requirePerm("tin-nhan");
  const db = await serverClient();
  const { error } = await db.rpc("team_send", { p_thread: String(f.get("thread") ?? ""), p_body: String(f.get("body") ?? "") });
  if (error) {
    const m = error.message;
    return {
      message: m.includes("rate_limited")
        ? "Gửi hơi nhanh, đợi một chút rồi gửi lại."
        : m.includes("empty_message")
          ? "Chưa nhập nội dung."
          : m.includes("not_allowed")
            ? "Bạn không gửi được vào cuộc trò chuyện này."
            : "Chưa gửi được. Đã chạy migration 20271205110000_academy_role_fixes.sql bên NexusZone Play chưa?",
    };
  }
  revalidatePath("/quan-ly/tin-nhan");
  revalidatePath("/coach/tin-nhan");
  return { ok: true, message: "" };
}
