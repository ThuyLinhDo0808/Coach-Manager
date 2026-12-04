import { PermissionsForm } from "@/components/settings/member-forms";
import { SettingsShell } from "@/components/settings/shell";
import { MembersDirectory } from "@/components/settings/members-directory";
import type { CoachSettings } from "@/lib/settings";
import type { InviteRow, MemberRow } from "@/lib/settings-types";

/**
 * Thành viên & quyền — chỉ xem. Tài khoản đội ngũ (tạo, thêm tài khoản có sẵn, đổi vai trò, gỡ khỏi đội) do Admin
 * NexusZone làm trong phần mềm NexusZone Admin; ở đây quản lý xem danh sách (lọc theo vai trò, tìm, xem thêm — dùng được
 * khi đội ngũ lên hàng trăm người), bảng quyền theo vai trò (thu gọn) và chỉnh cách chia nhu cầu cho sale.
 */
export function MembersView({ members, invites, settings, selfId }: { members: MemberRow[]; invites: InviteRow[]; settings: CoachSettings; selfId: string }) {
  const sub = `${members.length + invites.length} người`;
  const nameOf = (m: { display_name: string | null; username?: string | null; email: string | null }) => m.display_name ?? (m.username ? `@${m.username}` : null) ?? m.email ?? "Thành viên";
  const subOf = (m: { display_name: string | null; username?: string | null; email: string | null }) => (m.display_name ? (m.username ? `@${m.username}` : m.email) : null);
  const rows = [
    ...members.map((m) => ({ key: m.user_id, name: nameOf(m), sub: subOf(m), roles: m.roles, self: m.user_id === selfId, waiting: false })),
    ...invites.map((i) => ({ key: i.id, name: nameOf(i), sub: subOf(i), roles: i.roles, self: false, waiting: true })),
  ];

  return (
    <SettingsShell on="thanh-vien" sub={sub}>
      <MembersDirectory rows={rows} />
      <PermissionsForm permissions={settings.permissions} leadAssign={settings.lead_assign} />
    </SettingsShell>
  );
}
