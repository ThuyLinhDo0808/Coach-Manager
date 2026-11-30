import "server-only";
import { cache } from "react";
import { hasSupabase } from "@/lib/env";
import { serverClient } from "@/lib/supabase/server";

export type Account = {
  /** Có trong đội của trung tâm (coach_members, kể cả vừa nhận lời mời). */
  staff: boolean;
  /** Đăng nhập bằng tài khoản NexusZone (là / có thể là học viên). */
  student: boolean;
};

/** Tài khoản đang đăng nhập là ai. Chưa đăng nhập thì null. */
export const currentAccount = cache(async (): Promise<Account | null> => {
  if (!hasSupabase) return null;
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const student = typeof (data.user.app_metadata ?? {}).nz_user_id === "string";
  const member = () => supabase.from("coach_members").select("coach_id").eq("user_id", data.user.id).limit(1).maybeSingle();
  let { data: row } = await member();
  if (!row) {
    // Có thể vừa được mời vào đội (theo email): nhận lời mời rồi đọc lại.
    const { data: accepted } = await supabase.rpc("accept_invite");
    if (accepted) ({ data: row } = await member());
  }
  return { staff: !!row, student };
});

/**
 * Trang đầu tiên sau khi đăng nhập, theo tài khoản: đội ngũ vào khu làm việc (/quan-ly tự chuyển coach,
 * trợ giảng sang /coach), học viên vào /hoc-vien. Không thuộc nhóm nào thì null.
 */
export function homeOf(acc: Account | null): string | null {
  if (!acc) return null;
  if (acc.staff) return "/quan-ly";
  if (acc.student) return "/hoc-vien";
  return null;
}

/** Chỉ nhận đường dẫn nội bộ trong khu học viên (trang cần quay lại sau đăng nhập, ví dụ điểm danh QR). */
export function safeNext(p: string | null | undefined): string | null {
  return p && p.startsWith("/hoc-vien/") && !p.startsWith("//") && p.length <= 300 ? p : null;
}
