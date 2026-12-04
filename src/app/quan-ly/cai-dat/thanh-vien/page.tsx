import { MembersView } from "@/components/settings/members-view";
import { requireOwner } from "@/lib/owner";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Phân quyền" };

export default async function ThanhVienPage() {
  const session = await requireOwner();
  return <MembersView settings={getSettings(session.coach.settings)} />;
}
