import type { CoachBlock, CoachHour, CoachSchedule } from "@/lib/coach-hours";
import { serverClient } from "@/lib/supabase/server";
import type { ClassRow, SessionRow } from "@/lib/teaching";
import { vnDate, vnTime } from "@/lib/time";

/**
 * Khung giờ dạy + khoá lịch theo phiên (RLS: coach thấy của mình, Quản lý đào tạo / sale thấy cả trung tâm).
 * `ok = false` khi database chưa chạy migration 20270103000000_coach_hours.sql.
 */
export async function getCoachHours(coachId: string, opts: { userId?: string; fromDay?: string } = {}): Promise<{ ok: boolean; hours: CoachHour[]; blocks: CoachBlock[] }> {
  const db = await serverClient();
  let h = db.from("coach_hours").select("id, user_id, weekday, start_time, end_time").eq("coach_id", coachId);
  let b = db.from("coach_blocks").select("id, user_id, day, start_time, end_time, note").eq("coach_id", coachId);
  if (opts.userId) {
    h = h.eq("user_id", opts.userId);
    b = b.eq("user_id", opts.userId);
  }
  if (opts.fromDay) b = b.gte("day", opts.fromDay);
  const [hr, br] = await Promise.all([h.order("weekday").order("start_time"), b.order("day").order("start_time")]);
  if (hr.error || br.error) return { ok: false, hours: [], blocks: [] };
  const t5 = (x: string | null) => (x ? x.slice(0, 5) : null);
  return {
    ok: true,
    hours: (hr.data ?? []).map((x) => ({ ...x, start_time: x.start_time.slice(0, 5), end_time: x.end_time.slice(0, 5) })) as CoachHour[],
    blocks: (br.data ?? []).map((x) => ({ ...x, start_time: t5(x.start_time), end_time: t5(x.end_time) })) as CoachBlock[],
  };
}

/** Người dạy của buổi: người dạy riêng của buổi, không có thì coach chính của lớp. */
export const teacherOfSession = (s: SessionRow, classes: Pick<ClassRow, "id" | "main_coach_id">[]) =>
  s.teacher_id ?? classes.find((c) => c.id === s.class_id)?.main_coach_id ?? null;

/** Lịch từng coach (khung giờ, khoá lịch, buổi đang dạy chưa huỷ) để kiểm tra trống / bận. */
export function schedulesOf(
  ids: string[],
  data: { hours: CoachHour[]; blocks: CoachBlock[] },
  sessions: SessionRow[],
  classes: Pick<ClassRow, "id" | "main_coach_id">[],
): CoachSchedule[] {
  return ids.map((id) => ({
    id,
    hours: data.hours.filter((h) => h.user_id === id).map((h) => ({ weekday: h.weekday, start: h.start_time, end: h.end_time })),
    blocks: data.blocks.filter((b) => b.user_id === id).map((b) => ({ day: b.day, start: b.start_time, end: b.end_time })),
    busy: sessions
      .filter((s) => s.status !== "huy" && teacherOfSession(s, classes) === id)
      .map((s) => ({ day: vnDate(s.starts_at), start: vnTime(s.starts_at), end: vnTime(s.ends_at) })),
  }));
}
