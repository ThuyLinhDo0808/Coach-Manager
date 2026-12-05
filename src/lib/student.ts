import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { hasSupabase } from "@/lib/env";
import { serverClient } from "@/lib/supabase/server";
import type { MyReview } from "@/lib/portal";
import type { AttendanceStatus, Scores } from "@/lib/teaching";

// Khu học viên (/hoc-vien): đăng nhập bằng tài khoản NexusZone, dữ liệu đọc qua hàm my_portal()
// (supabase/migrations/20261201000000_student_portal.sql) — chỉ của chính học viên, không học phí / SĐT.

export type PortalSession = {
  id: string;
  starts_at: string;
  ends_at: string;
  class_title: string | null;
  kind: string;
  seq: number | null;
  status: string;
  venue_name: string | null;
  venue_address: string | null;
  maps_url: string | null;
  teacher_name: string | null;
  attendance: AttendanceStatus | null;
  by_student: boolean;
  note: string | null;
  /** Buổi học bù (ghép lớp khác hoặc buổi bù riêng). */
  makeup?: boolean;
  /** Học viên báo nghỉ sau hạn: tính như vắng. */
  late?: boolean;
};

export type PortalFeedback = {
  session_id: string;
  starts_at: string;
  class_title: string | null;
  seq: number | null;
  teacher_name: string | null;
  scores: Scores;
  comment: string | null;
  video_url: string | null;
  homework: { title: string; youtube_id: string | null } | null;
};

export type PortalCenter = {
  coach_id: string;
  center_name: string;
  center_slug: string;
  center_avatar: string | null;
  notice_hours: number;
  student: { id: string; full_name: string; status: string; dupr_start: number | null; dupr_current: number | null; linked_at: string | null };
  packages: {
    enrollment_id: string;
    class_title: string;
    sessions_total: number | null;
    used: number;
    status: string;
    final_dupr: number | null;
    /** Trình độ coach chấm đầu / cuối khoá, lời tổng kết, video tổng kết (20271205140000, chưa chạy migration thì không có). */
    level_start?: number | null;
    level_end?: number | null;
    final_note?: string | null;
    final_video_url?: string | null;
  }[];
  sessions: PortalSession[];
  feedback: PortalFeedback[];
  videos: { id: string; title: string; youtube_id: string; description: string | null; level: string | null; duration_text: string | null }[];
};

export type StudentAccount = { userId: string; email: string; nzUserId: string | null; name: string | null };

/** Tài khoản đang đăng nhập khu học viên. Chưa đăng nhập thì về trang đăng nhập học viên. */
export const requireStudent = cache(async (): Promise<StudentAccount> => {
  if (!hasSupabase) redirect("/dang-nhap");
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/dang-nhap");
  const meta = (data.user.app_metadata ?? {}) as { nz_user_id?: unknown };
  const user = (data.user.user_metadata ?? {}) as { name?: unknown };
  return {
    userId: data.user.id,
    email: data.user.email ?? "",
    nzUserId: typeof meta.nz_user_id === "string" ? meta.nz_user_id : null,
    name: typeof user.name === "string" ? user.name : null,
  };
});

export async function getPortal(): Promise<PortalCenter[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase.rpc("my_portal");
  if (error) {
    console.error("my_portal", error);
    return [];
  }
  return (data ?? []) as PortalCenter[];
}

// ------------------------------------------------------------------ khu học viên kiểu Tutelo (20261212000000_portal_chat.sql)
export type ChatFace = { name: string; avatar: string | null; title: string; slug: string | null };
export type ChatThread = {
  id: string;
  coach_id: string;
  staff_user_id: string | null;
  last_at: string;
  staff: ChatFace;
  last: { body: string; from_student: boolean; created_at: string } | null;
  unread: number;
};
export type ChatMessage = { id: string; body: string; from_student: boolean; created_at: string; author: string | null };
export type ChatDetail = {
  id: string;
  coach_id: string;
  staff_user_id: string | null;
  staff: ChatFace;
  student: { id: string; name: string };
  messages: ChatMessage[];
};
export type Certificate = {
  enrollment_id: string;
  class_title: string;
  graduated_at: string | null;
  final_dupr: number | null;
  final_note: string | null;
  sessions_total: number | null;
};
export type Progress = {
  coach_id: string;
  total_sessions: number;
  total_minutes: number;
  weeks: { week: string; sessions: number; minutes: number }[];
  remind_email?: boolean;
  certificates: Certificate[];
};

/** Cuộc trò chuyện của học viên (chưa chạy migration thì rỗng). */
export const getThreads = cache(async (): Promise<ChatThread[]> => {
  const { data, error } = await (await serverClient()).rpc("my_threads");
  if (error) {
    console.error("my_threads", error.message);
    return [];
  }
  return (data ?? []) as ChatThread[];
});

/** Tin nhắn một cuộc trò chuyện (đánh dấu đã đọc). */
export async function getThread(id: string): Promise<ChatDetail | null> {
  const { data, error } = await (await serverClient()).rpc("thread_messages", { p_thread: id });
  if (error) return null;
  return data as ChatDetail;
}

/** Giờ đã học, 12 tuần gần nhất, chứng nhận — theo từng trung tâm đã gắn. */
export const getProgress = cache(async (): Promise<Progress[]> => {
  const { data, error } = await (await serverClient()).rpc("my_progress");
  if (error) {
    console.error("my_progress", error.message);
    return [];
  }
  return (data ?? []) as Progress[];
});

/** Sao học viên đã chấm cho từng buổi (chưa chạy migration 20261214000000 thì rỗng). */
export const getMyRatings = cache(async (): Promise<Map<string, number>> => {
  const { data, error } = await (await serverClient()).rpc("my_ratings");
  if (error) return new Map();
  return new Map(((data ?? []) as { session_id: string; stars: number }[]).map((r) => [r.session_id, r.stars]));
});

/** Đánh giá khoá học học viên đã gửi, theo đăng ký (chưa chạy migration 20261224000000 thì rỗng). */
export const getMyReviews = cache(async (): Promise<Map<string, MyReview>> => {
  const { data, error } = await (await serverClient()).rpc("my_student_reviews");
  if (error) return new Map();
  return new Map(((data ?? []) as MyReview[]).map((r) => [r.enrollment_id, r]));
});
