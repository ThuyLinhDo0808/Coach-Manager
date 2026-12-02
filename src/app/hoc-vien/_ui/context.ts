import "server-only";
import { cache } from "react";
import { getCoach } from "@/lib/data";
import { currentAccount } from "@/lib/home";
import { getPortal, requireStudent } from "@/lib/student";

/** Dữ liệu chung của mọi trang khu học viên: tài khoản, trung tâm đang xem (trung tâm mặc định, không có thì trung tâm đầu tiên). */
export const portalContext = cache(async () => {
  const me = await requireStudent();
  const [coach, centers, acc] = await Promise.all([getCoach(), getPortal(), currentAccount()]);
  const center = centers.find((c) => c.coach_id === coach?.id) ?? centers[0] ?? null;
  const brand = coach?.display_name ?? center?.center_name ?? "Trung tâm pickleball";
  const who = center?.student.full_name ?? me.name ?? me.email;
  return { me, coach, centers, center, acc, brand, who, first: who.trim().split(/\s+/).pop() ?? who };
});
