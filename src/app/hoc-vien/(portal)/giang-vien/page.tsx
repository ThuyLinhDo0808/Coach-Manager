import { getTeam } from "@/lib/data";
import { getFreeTimes } from "@/lib/free-times-data";
import { portalContext } from "../../_ui/context";
import { CoachGrid } from "../../_ui/coach-grid";

export const metadata = { title: "Giảng viên" };

/** Giảng viên (mẫu Tutelo "Teachers"): mọi coach của trung tâm, tìm, sắp xếp, lưu; vào hồ sơ để đặt lịch / nhắn tin. */
export default async function StudentTeachers() {
  const { center } = await portalContext();
  if (!center) return null;
  const team = await getTeam();
  const free = await Promise.all(team.map((t) => (t.user_id ? getFreeTimes(center.coach_id, t.user_id) : Promise.resolve([]))));
  return (
    <CoachGrid
      coaches={team.map((t, i) => ({
        slug: t.slug,
        name: t.display_name,
        title: t.title ?? "Coach",
        avatar: t.avatar_url,
        dupr: t.dupr,
        years: Number(String(t.stat_years).replace(/[^0-9]/g, "")) || 0,
        area: t.area,
        tagline: t.tagline,
        slots: free[i].length,
        canChat: Boolean(t.user_id),
      }))}
    />
  );
}
