import "server-only";
import { cache } from "react";
import { hasSupabase } from "@/lib/env";
import { serverClient } from "@/lib/supabase/server";

export type Account = {
  /** Có trong đội của trung tâm (coach_members, kể cả vừa nhận lời mời). */
  staff: boolean;
  /** Đăng nhập bằng tài khoản NexusZone (là / có thể là học viên). */
  student: boolean;
  /** Chỉ có vai trò Cổ đông (không dùng web). */
  onlyShareholder?: boolean;
};

/** Tài khoản đang đăng nhập là ai. Chưa đăng nhập thì null. */
export const currentAccount = cache(async (): Promise<Account | null> => {
  if (!hasSupabase) return null;
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const student = typeof (data.user.app_metadata ?? {}).nz_user_id === "string";
  // Thành viên chỉ có vai trò Cổ đông không dùng web (05/12/2026) — coi như không thuộc đội ngũ trên web.
  const member = async () => {
    const res = await supabase.from("coach_members").select("role, roles").eq("user_id", data.user.id);
    const rows = (res.data ?? []) as { role: string; roles: string[] | null }[];
    return { data: rows.find((r) => (r.roles?.length ? r.roles.some((x) => x !== "co-dong") : r.role !== "co-dong")) ?? null, any: rows.length > 0 };
  };
  let { data: row, any } = await member();
  if (!row && !any) {
    // Có thể vừa được mời vào đội (theo email): nhận lời mời rồi đọc lại.
    const { data: accepted } = await supabase.rpc("accept_invite");
    if (accepted) ({ data: row, any } = await member());
  }
  return { staff: !!row, student, onlyShareholder: !row && any };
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
