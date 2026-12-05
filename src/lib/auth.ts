import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { hasSupabase } from "@/lib/env";
import { serverClient } from "@/lib/supabase/server";
import { permsFor, rolesInZone, zoneOf, zonesFor, type Perm, type Role, type Zone } from "@/lib/permissions";
import { currentZone } from "@/lib/zone";
import type { Coach, MemberRole } from "@/lib/types";

export type Session = {
  userId: string;
  email: string;
  /** Vai trò chính (cột cũ, "owner" = coach chủ). */
  role: MemberRole;
  /** Vai trò dùng trong khu đang mở (quyền, menu, lọc dữ liệu đều theo đây). */
  roles: Role[];
  /** Mọi vai trò của người này (để chuyển khu). */
  allRoles: Role[];
  /** Khu đang mở và đường dẫn gốc của nó. */
  zone: Zone;
  base: string;
  /** Các khu người này vào được. */
  zones: Zone[];
  perms: Perm[];
  /** Vừa là đội ngũ vừa là học viên đã liên kết: nút chọn khu có thêm "Học viên". */
  student: boolean;
  memberName: string | null;
  coach: Coach;
};

/** Người đang đăng nhập + coach họ thuộc về. Chưa đăng nhập thì chuyển về /dang-nhap. */
export const requireSession = cache(async (): Promise<Session> => {
  if (!hasSupabase) redirect("/dang-nhap");
  const supabase = await serverClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/dang-nhap");

  const readMember = () =>
    supabase.from("coach_members").select("role, roles, display_name, coaches(*)").eq("user_id", auth.user.id).limit(1).maybeSingle();
  let { data: member } = await readMember();
  if (!member?.coaches) {
    // Chưa ở đội nào: có thể vừa được mời. Nhận lời mời theo email (hàm accept_invite) rồi đọc lại một lần.
    const { data: accepted } = await supabase.rpc("accept_invite");
    if (accepted) ({ data: member } = await readMember());
  }
  if (!member?.coaches) redirect("/dang-nhap?loi=chua-co-quyen");

  // Mỗi khu chỉ dùng vai trò thuộc khu đó. Không có vai trò nào ở khu này thì sang khu mình vào được.
  const allRoles = rolesOf(member);
  const zones = zonesFor(allRoles).map((z) => z.value);
  const zone = await currentZone();
  const roles = rolesInZone(allRoles, zone);
  // Chỉ có vai trò Cổ đông: không vào web (tài chính Academy xem trong phần mềm NexusZone Admin — chủ sản phẩm 05/12/2026).
  if (!roles.length) redirect(zones.length ? zoneOf(zones[0]).href : allRoles.includes("co-dong") ? "/dang-nhap?loi=co-dong" : "/dang-nhap?loi=chua-co-quyen");

  // Chỉ hiện "Học viên" ở nút chọn khu khi tài khoản NexusZone này đang là học viên đã liên kết (không phải mọi đội ngũ).
  const student =
    typeof (auth.user.app_metadata ?? {}).nz_user_id === "string" && (await supabase.rpc("am_student")).data === true;

  return {
    userId: auth.user.id,
    email: auth.user.email ?? "",
    role: member.role as MemberRole,
    roles,
    allRoles,
    zone,
    base: zoneOf(zone).href,
    zones,
    perms: permsFor(roles),
    student,
    memberName: member.display_name,
    coach: member.coaches as unknown as Coach,
  };
});

/** Vai trò từ dòng coach_members; database chưa chạy migration vai trò thì suy ra từ cột role cũ. */
function rolesOf(m: { role: string; roles?: string[] | null }): Role[] {
  if (m.roles?.length) return m.roles as Role[];
  return m.role === "owner" ? ["chu", "coach"] : [m.role as Role];
}

export const can = (session: Session, perm: Perm) => session.perms.includes(perm);

/** Bắt buộc có quyền: không có thì về Tổng quan của khu đang mở. Dùng ở đầu mọi trang và server action. */
export async function requirePerm(...anyOf: Perm[]): Promise<Session> {
  const session = await requireSession();
  if (!anyOf.some((p) => session.perms.includes(p))) redirect(`${session.base}?khong-du-quyen=1`);
  return session;
}
