import Link from "next/link";
import { PermissionsForm } from "@/components/settings/member-forms";
import { SettingsShell } from "@/components/settings/shell";
import type { CoachSettings } from "@/lib/settings";

/**
 * Phân quyền: bảng quyền theo vai trò và cách chia nhu cầu cho sale. Danh sách nhân sự nằm ở Đội ngũ › Danh sách
 * (04/12, chủ sản phẩm); tài khoản / vai trò từng người do Admin NexusZone quản lý trong phần mềm NexusZone Admin.
 */
export function MembersView({ settings }: { settings: CoachSettings }) {
  return (
    <SettingsShell on="thanh-vien" act={<Link href="/quan-ly/doi-ngu" className="btn">Danh sách đội ngũ</Link>}>
      <PermissionsForm permissions={settings.permissions} leadAssign={settings.lead_assign} />
    </SettingsShell>
  );
}
