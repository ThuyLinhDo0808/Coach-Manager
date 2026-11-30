import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { hasSupabase } from "@/lib/env";
import { serverClient } from "@/lib/supabase/server";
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
  packages: { enrollment_id: string; class_title: string; sessions_total: number | null; used: number; status: string; final_dupr: number | null }[];
  sessions: PortalSession[];
  feedback: PortalFeedback[];
  videos: { id: string; title: string; youtube_id: string; description: string | null; level: string | null; duration_text: string | null }[];
};

export type StudentAccount = { userId: string; email: string; nzUserId: string | null; name: string | null };

/** Tài khoản đang đăng nhập khu học viên. Chưa đăng nhập thì về trang đăng nhập học viên. */
export const requireStudent = cache(async (): Promise<StudentAccount> => {
  if (!hasSupabase) redirect("/hoc-vien/dang-nhap");
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/hoc-vien/dang-nhap");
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
