import "server-only";
import type { Session } from "@/lib/auth";
import type { ChatDetail, ChatFace } from "@/lib/student";
import { serverClient } from "@/lib/supabase/server";

// Tin nhắn với học viên, phía đội ngũ (migration 20261212000000_portal_chat.sql). Quyền do chat_staff_can() quyết định:
// coach thấy cuộc trò chuyện học viên mở với mình; sale + quản lý đào tạo thấy cuộc với trung tâm; quản lý đào tạo thấy hết.

export type StaffThread = {
  id: string;
  last_at: string;
  staff_user_id: string | null;
  student: { id: string; name: string };
  to: ChatFace;
  last: { body: string; from_student: boolean; created_at: string } | null;
  unread: number;
};

/** Cuộc trò chuyện người này trả lời được; ở khu Coach chỉ lấy cuộc học viên mở với chính mình. */
export async function getStaffThreads(session: Session): Promise<StaffThread[]> {
  const { data, error } = await (await serverClient()).rpc("staff_threads", { p_coach: session.coach.id });
  if (error) {
    console.error("staff_threads", error.message);
    return [];
  }
  const all = (data ?? []) as StaffThread[];
  return session.zone === "coach" ? all.filter((t) => t.staff_user_id === session.userId) : all;
}

export async function getStaffThread(id: string): Promise<ChatDetail | null> {
  const { data, error } = await (await serverClient()).rpc("thread_messages", { p_thread: id });
  if (error) return null;
  return data as ChatDetail;
}
