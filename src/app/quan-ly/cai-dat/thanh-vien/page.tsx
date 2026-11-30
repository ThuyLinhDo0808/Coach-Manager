import { MembersView } from "@/components/settings/members-view";
import { NEXUSZONE_API_URL } from "@/lib/env";
import { requireOwner } from "@/lib/owner";
import { getSettings } from "@/lib/settings";
import { getMemberRows, getPendingInvites, getStaffAccounts } from "@/lib/settings-data";

export const metadata = { title: "Phân quyền" };

export default async function ThanhVienPage({ searchParams }: { searchParams: Promise<{ sua?: string }> }) {
  const { sua } = await searchParams;
  const session = await requireOwner();
  const [rows, pending, accounts] = await Promise.all([getMemberRows(session.coach.id), getPendingInvites(session.coach.id), getStaffAccounts(session.coach.id)]);
  const withAccount = <T extends { nz_user_id: string | null }>(r: T) => ({ ...r, ...(r.nz_user_id ? accounts.get(r.nz_user_id) : undefined) });
  return (
    <MembersView
      members={rows.map((m) => withAccount({ ...m, nz_user_id: m.nz_user_id ?? null }))}
      invites={pending.map((i) => withAccount({ ...i, nz_user_id: i.nz_user_id ?? null }))}
      settings={getSettings(session.coach.settings)}
      selfId={session.userId}
      editId={sua}
      apiUrl={NEXUSZONE_API_URL}
    />
  );
}
