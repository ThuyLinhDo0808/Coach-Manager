import { ProfileForm } from "@/components/settings/profile-form";
import { requireOwner } from "@/lib/owner";

export const metadata = { title: "Liên hệ & tuyển sinh" };

export default async function HoSoPage() {
  const session = await requireOwner();
  return <ProfileForm coach={session.coach} />;
}
