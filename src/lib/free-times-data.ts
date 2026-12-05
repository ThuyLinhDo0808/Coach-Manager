import "server-only";
import { cache } from "react";
import { hasSupabase } from "@/lib/env";
import type { FreeTime } from "@/lib/free-times";
import { serverClient } from "@/lib/supabase/server";
import { vnDate } from "@/lib/time";

/**
 * Giờ trống của một coach (userId) — hoặc của trung tâm (null: còn coach nào trống) — trong `days` ngày tới,
 * tính ở database từ khung giờ dạy, khoá lịch và buổi đang dạy (`coach_free_times`, migration 20271205110000 bên NexusZone Play).
 */
export const getFreeTimes = cache(async (coachId: string, userId: string | null, days = 14): Promise<FreeTime[]> => {
  if (!hasSupabase) return [];
  const db = await serverClient();
  const { data, error } = await db.rpc("coach_free_times", { p_coach: coachId, p_user: userId, p_from: vnDate(), p_days: days });
  if (error) {
    console.error("coach_free_times", error.message);
    return [];
  }
  return (data ?? []) as FreeTime[];
});
