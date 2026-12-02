import { getFreeSlots, getTeam } from "@/lib/data";
import { portalContext } from "../../_ui/context";
import { CoachGrid } from "../../_ui/coach-grid";
import { slotsOf } from "../../_ui/helpers";

export const metadata = { title: "Giảng viên" };

/** Giảng viên (mẫu Tutelo "Teachers"): mọi coach của trung tâm, tìm, sắp xếp, lưu; vào hồ sơ để đặt lịch / nhắn tin. */
export default async function StudentTeachers() {
  const { center } = await portalContext();
  if (!center) return null;
  const [team, slots] = await Promise.all([getTeam(), getFreeSlots()]);
  return (
    <CoachGrid
      coaches={team.map((t) => ({
        slug: t.slug,
        name: t.display_name,
        title: t.title ?? "Coach",
        avatar: t.avatar_url,
        dupr: t.dupr,
        years: Number(String(t.stat_years).replace(/[^0-9]/g, "")) || 0,
        area: t.area,
        tagline: t.tagline,
        slots: slotsOf(slots, t.user_id).length,
        canChat: Boolean(t.user_id),
      }))}
    />
  );
}
