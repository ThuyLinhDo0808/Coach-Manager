import Link from "next/link";
import { revokeInvite } from "@/app/quan-ly/cai-dat/actions";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { MemberForm, PermissionsForm, StaffForm, StaffRemoveButton } from "@/components/settings/member-forms";
import { SettingsShell } from "@/components/settings/shell";
import type { CoachSettings } from "@/lib/settings";
import type { InviteRow, MemberRow } from "@/lib/settings-types";
import { roleLabel, type Role } from "@/lib/permissions";

const BASE = "/quan-ly/cai-dat/thanh-vien";
const COLOR: Record<Role, string> = {
  chu: "var(--amber)", "quan-ly": "var(--indigo)", "co-dong": "var(--slate)", coach: "var(--teal)", sale: "var(--pink)", "tro-giang": "var(--cyan)",
};
const Roles = ({ roles }: { roles: Role[] }) => (
  <span className="flex flex-wrap gap-1">
    {roles.map((r) => (
      <span key={r} className="pill n">{roleLabel(r)}</span>
    ))}
  </span>
);

export function MembersView({
  members,
  invites,
  settings,
  selfId,
  editId,
  apiUrl,
}: {
  members: MemberRow[];
  invites: InviteRow[];
  settings: CoachSettings;
  selfId: string;
  editId?: string;
  apiUrl: string;
}) {
  const editing = members.find((m) => m.user_id === editId) ?? null;
  const count = (r: Role) => members.filter((m) => m.roles.includes(r)).length;
  const sub = [`${members.length} người`, `${count("coach")} coach`, `${count("sale")} sale`, `${count("tro-giang")} trợ giảng`, invites.length ? `${invites.length} chờ đăng nhập lần đầu` : null].filter(Boolean).join(", ");
  const nameOf = (m: MemberRow) => m.display_name ?? (m.username ? `@${m.username}` : null) ?? m.email ?? roleLabel(m.roles[0]);
  const subOf = (m: { display_name: string | null; username?: string | null; email: string | null }) =>
    m.display_name ? (m.username ? `@${m.username}` : m.email) : null;
  const inviteName = (i: InviteRow) => i.display_name ?? (i.username ? `@${i.username}` : null) ?? i.email ?? "Thành viên mới";
  const face = (name: string, roles: Role[], size: number) => <Avatar name={name} size={size} style={{ background: COLOR[roles[0]] ?? "var(--slate)", color: "#fff" }} />;
  const revoke = (i: InviteRow) =>
    i.nz_user_id ? (
      <StaffRemoveButton apiUrl={apiUrl} nzUserId={i.nz_user_id} name={inviteName(i)} created={i.created_by_academy} label="Huỷ" />
    ) : (
    <form action={revokeInvite}>
      <input type="hidden" name="id" value={i.id} />
      <button className="btn sm ghost">Thu hồi</button>
    </form>
    );

  return (
    <SettingsShell
      on="thanh-vien"
      sub={sub}
      act={
        <Link href={`${BASE}#moi`} className="btn primary">
          <Icon name="plus" /> Thêm thành viên
        </Link>
      }
    >
      <div className="card">
        <h2 className="h2">Thành viên</h2>
        <table className="tbl hide-m">
          <thead>
            <tr>
              <th style={{ paddingLeft: 0 }}>Người</th>
              <th>Vai trò</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.user_id}>
                <td style={{ paddingLeft: 0 }}>
                  <span className="flex items-center gap-2.5">
                    {face(nameOf(m), m.roles, 32)}
                    <span className="min-w-0">
                      <b className="block truncate">
                        {nameOf(m)}
                        {m.user_id === selfId && <span className="font-medium text-faint"> · bạn</span>}
                      </b>
                      {subOf(m) && <span className="block truncate text-[13px] text-faint">{subOf(m)}</span>}
                    </span>
                  </span>
                </td>
                <td>
                  <Roles roles={m.roles} />
                </td>
                <td>
                  <span className="pill good">Đang hoạt động</span>
                </td>
                <td style={{ textAlign: "right", paddingRight: 0 }}>
                  <Link href={`${BASE}?sua=${m.user_id}#sua`} className="btn sm ghost">
                    Sửa
                  </Link>
                </td>
              </tr>
            ))}
            {invites.map((i) => (
              <tr key={i.id}>
                <td style={{ paddingLeft: 0 }}>
                  <span className="flex items-center gap-2.5">
                    {face(inviteName(i), i.roles, 32)}
                    <span className="min-w-0">
                      <b className="block truncate">{inviteName(i)}</b>
                      {subOf(i) && <span className="block truncate text-[13px] text-faint">{subOf(i)}</span>}
                    </span>
                  </span>
                </td>
                <td>
                  <Roles roles={i.roles} />
                </td>
                <td>
                  <span className="pill warn">{i.nz_user_id ? "Chờ đăng nhập lần đầu" : "Chờ nhận lời mời"}</span>
                </td>
                <td style={{ paddingRight: 0 }}>
                  <div className="flex justify-end">{revoke(i)}</div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="only-m">
          {members.map((m) => (
            <Link key={m.user_id} href={`${BASE}?sua=${m.user_id}#sua`} className="divide-row flex items-center gap-2.5 py-[11px]">
              {face(nameOf(m), m.roles, 36)}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <b className="min-w-0 truncate">
                    {nameOf(m)}
                  </b>
                  <span className="pill good">Hoạt động</span>
                </div>
                <div className="truncate text-[13px] text-faint">{[m.user_id === selfId ? "Bạn" : null, m.roles.map(roleLabel).join(", ")].filter(Boolean).join(" · ")}</div>
              </div>
            </Link>
          ))}
          {invites.map((i) => (
            <div key={i.id} className="divide-row flex items-center gap-2.5 py-[11px]">
              {face(inviteName(i), i.roles, 36)}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <b className="min-w-0 truncate">
                    {inviteName(i)} · {i.roles.map(roleLabel).join(", ")}
                  </b>
                  <span className="pill warn">Chờ đăng nhập</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-[13px] text-faint">{subOf(i) ?? ""}</span>
                  {revoke(i)}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {editing && <MemberForm key={editing.user_id} member={editing} isSelf={editing.user_id === selfId} apiUrl={apiUrl} />}
      <StaffForm apiUrl={apiUrl} />
      <PermissionsForm permissions={settings.permissions} leadAssign={settings.lead_assign} />
    </SettingsShell>
  );
}
