import "server-only";
import type { Session } from "@/lib/auth";
import type { ChatDetail, ChatFace } from "@/lib/student";
import { serverClient } from "@/lib/supabase/server";

// Tin nhắn với học viên, phía đội ngũ (20261212000000_portal_chat.sql, 20261213000000_chat_private.sql). Hai hộp thư tách
// riêng: khu Quản lý = tin học viên gửi TRUNG TÂM (sale + quản lý đào tạo); khu Coach = tin học viên gửi riêng coach đó.
// Database (chat_staff_can) cũng chặn: không ai đọc được tin riêng của coach khác.

export type StaffThread = {
  id: string;
  last_at: string;
  staff_user_id: string | null;
  student: { id: string; name: string };
  to: ChatFace;
  last: { body: string; from_student: boolean; created_at: string } | null;
  unread: number;
  /** Đã xử lý (20261215000000_chat_done.sql; chưa chạy thì luôn false). */
  done?: boolean;
};

/** Hộp thư của khu đang mở; bỏ cuộc trò chuyện học viên mới mở mà chưa gửi tin nào. */
export async function getStaffThreads(session: Session): Promise<StaffThread[]> {
  const { data, error } = await (await serverClient()).rpc("staff_threads", { p_coach: session.coach.id });
  if (error) {
    console.error("staff_threads", error.message);
    return [];
  }
  const all = (data ?? []) as StaffThread[];
  return all.filter((t) => t.last && (session.zone === "coach" ? t.staff_user_id === session.userId : t.staff_user_id == null));
}

export async function getStaffThread(id: string): Promise<ChatDetail | null> {
  const { data, error } = await (await serverClient()).rpc("thread_messages", { p_thread: id });
  if (error) return null;
  return data as ChatDetail;
}

/** "Dấu" hộp thư (đổi khi có tin mới / đọc / chuyển trạng thái) để trang tự làm mới. */
export const threadsSig = (rows: StaffThread[]) => rows.map((t) => `${t.id}:${t.last_at}:${t.unread}:${t.done ? 1 : 0}`).join("|");

/** Số tin chưa đọc + dấu hộp thư cho menu (layout khu Quản lý / Coach). */
export async function staffChatBadge(session: Session): Promise<{ unread: number; sig: string } | undefined> {
  if (!session.perms.includes("tin-nhan")) return undefined;
  const rows = await getStaffThreads(session);
  return { unread: rows.reduce((n, t) => n + Number(t.unread || 0), 0), sig: threadsSig(rows) };
}
