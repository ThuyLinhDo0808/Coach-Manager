import { Avatar } from "@/components/avatar";
import { PermissionsForm } from "@/components/settings/member-forms";
import { SettingsShell } from "@/components/settings/shell";
import { Notice } from "@/components/ui-kit";
import type { CoachSettings } from "@/lib/settings";
import type { InviteRow, MemberRow } from "@/lib/settings-types";
import { roleLabel, type Role } from "@/lib/permissions";

const COLOR: Record<Role, string> = {
  chu: "var(--indigo)", "quan-ly": "var(--indigo)", "co-dong": "var(--slate)", coach: "var(--teal)", sale: "var(--pink)", "tro-giang": "var(--cyan)",
};
const Roles = ({ roles }: { roles: Role[] }) => (
  <span className="flex flex-wrap gap-1">
    {[...new Set(roles.map(roleLabel))].map((r) => (
      <span key={r} className="pill n">{r}</span>
    ))}
  </span>
);

/**
 * Thành viên & quyền — chỉ xem. Tài khoản đội ngũ (tạo, thêm tài khoản có sẵn, đổi vai trò, gỡ khỏi đội) do Admin
 * NexusZone làm trong phần mềm NexusZone Admin; ở đây quản lý xem danh sách và chỉnh cách chia nhu cầu cho sale.
 */
export function MembersView({ members, invites, settings, selfId }: { members: MemberRow[]; invites: InviteRow[]; settings: CoachSettings; selfId: string }) {
  const count = (r: Role) => members.filter((m) => m.roles.includes(r)).length;
  const sub = [`${members.length} người`, `${count("coach")} coach`, `${count("sale")} sale`, `${count("tro-giang")} trợ giảng`, invites.length ? `${invites.length} chờ đăng nhập lần đầu` : null].filter(Boolean).join(", ");
  const nameOf = (m: { display_name: string | null; username?: string | null; email: string | null }) => m.display_name ?? (m.username ? `@${m.username}` : null) ?? m.email ?? "Thành viên";
  const subOf = (m: { display_name: string | null; username?: string | null; email: string | null }) => (m.display_name ? (m.username ? `@${m.username}` : m.email) : null);
  const face = (name: string, roles: Role[], size: number) => <Avatar name={name} size={size} style={{ background: COLOR[roles[0]] ?? "var(--slate)", color: "#fff" }} />;
  const rows = [
    ...members.map((m) => ({ key: m.user_id, name: nameOf(m), sub: subOf(m), roles: m.roles, self: m.user_id === selfId, waiting: false })),
    ...invites.map((i) => ({ key: i.id, name: nameOf(i), sub: subOf(i), roles: i.roles, self: false, waiting: true })),
  ];

  return (
    <SettingsShell on="thanh-vien" sub={sub}>
      <div className="card">
        <h2 className="h2">Thành viên</h2>
        <Notice>
          Tài khoản đội ngũ do <b>Admin NexusZone</b> quản lý trong phần mềm NexusZone Admin: tạo tài khoản cho người mới, thêm tài
          khoản có sẵn, đổi vai trò, gỡ người không còn hợp tác. Cần thay đổi thì nhắn Admin.
        </Notice>
        <div className="mt-2">
          {rows.map((r) => (
            <div key={r.key} className="divide-row flex items-center gap-2.5 py-[11px]">
              {face(r.name, r.roles, 36)}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <b className="min-w-0 truncate">
                    {r.name}
                    {r.self && <span className="font-medium text-faint"> · bạn</span>}
                  </b>
                  <span className={`pill ${r.waiting ? "warn" : "good"}`}>{r.waiting ? "Chờ đăng nhập lần đầu" : "Đang hoạt động"}</span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  {r.sub && <span className="min-w-0 truncate text-[13px] text-faint">{r.sub}</span>}
                  <Roles roles={r.roles} />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      <PermissionsForm permissions={settings.permissions} leadAssign={settings.lead_assign} />
    </SettingsShell>
  );
}
