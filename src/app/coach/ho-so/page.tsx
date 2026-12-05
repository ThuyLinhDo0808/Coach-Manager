import { redirect } from "next/navigation";
import { PageHead } from "@/components/admin-shell";
import { MyProfileForm } from "@/components/settings/my-profile-form";
import { requireSession } from "@/lib/auth";
import { getMyTeamProfile } from "@/lib/settings-data";
import { serverClient } from "@/lib/supabase/server";

export const metadata = { title: "Hồ sơ của tôi" };

/** Coach tự viết hồ sơ công khai của mình (trang Đội ngũ, /doi-ngu/<mã>). Quản lý đào tạo chỉ xem. */
export default async function MyProfilePage() {
  const session = await requireSession();
  // Chỉ coach có hồ sơ giảng viên; trợ giảng không (05/12/2026).
  if (session.zone !== "coach" || !session.roles.includes("coach")) redirect(session.base);
  const [profile, me] = await Promise.all([
    getMyTeamProfile(session.coach.id, session.userId),
    (await serverClient()).from("coach_members").select("birth_date").eq("coach_id", session.coach.id).eq("user_id", session.userId).maybeSingle(),
  ]);
  const birthDate = me.error ? null : ((me.data as { birth_date: string | null } | null)?.birth_date ?? null);
  return (
    <>
      <PageHead
        icon="team"
        color="teal"
        title="Hồ sơ của tôi"
        sub={profile ? (profile.is_public ? `Đang hiện trên trang công khai · /doi-ngu/${profile.slug}` : "Đang ẩn khỏi trang công khai") : "Chưa có hồ sơ — điền và bấm Tạo hồ sơ để học viên thấy bạn ở trang Đội ngũ"}
      >
        {profile?.is_public && (
          <a href={`/doi-ngu/${profile.slug}`} target="_blank" rel="noreferrer" className="btn">
            Xem trang công khai
          </a>
        )}
      </PageHead>
      <MyProfileForm profile={profile} birthDate={birthDate} name={profile ? profile.display_name : (session.memberName ?? "")} />
    </>
  );
}
