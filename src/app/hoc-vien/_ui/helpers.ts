import type { PublicFreeSlot } from "@/lib/data";
import { addDays } from "@/lib/time";

export const MONTHS = ["", "Th1", "Th2", "Th3", "Th4", "Th5", "Th6", "Th7", "Th8", "Th9", "Th10", "Th11", "Th12"];
export const WEEKDAYS = ["", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];

/** Thứ trong tuần của một ngày "YYYY-MM-DD": 1 = Thứ 2 … 7 = Chủ nhật (như free_slots.weekday). */
export const weekdayOf = (date: string) => ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** Giờ rảnh của một coach: của riêng coach đó + giờ rảnh chung của trung tâm (không gắn coach). */
export const slotsOf = (slots: PublicFreeSlot[], staffUserId: string | null | undefined) =>
  slots.filter((s) => !s.staff_user_id || (staffUserId != null && s.staff_user_id === staffUserId));

/** n ngày rảnh gần nhất (từ ngày mai) theo các giờ rảnh lặp hằng tuần. */
export function nextFreeDays(slots: PublicFreeSlot[], today: string, n = 3, days = 21): { date: string; slot: PublicFreeSlot }[] {
  const out: { date: string; slot: PublicFreeSlot }[] = [];
  for (let i = 1; i <= days && out.length < n; i++) {
    const d = addDays(today, i);
    for (const s of slots.filter((x) => x.weekday === weekdayOf(d)).sort((a, b) => a.start_time.localeCompare(b.start_time))) {
      if (out.length < n) out.push({ date: d, slot: s });
    }
  }
  return out;
}

/** Số tuần liên tiếp có đi học, tính tới tuần này (tuần này chưa học thì tính từ tuần trước). */
export function streakWeeks(weeks: { week: string; sessions: number }[], today: string): number {
  const has = new Set(weeks.filter((w) => w.sessions > 0).map((w) => w.week));
  let monday = addDays(today, -(weekdayOf(today) - 1));
  if (!has.has(monday)) monday = addDays(monday, -7);
  let n = 0;
  while (has.has(monday)) {
    n++;
    monday = addDays(monday, -7);
  }
  return n;
}

export const hm = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h} giờ${m ? ` ${m} phút` : ""}` : `${m} phút`;
};

export const hhmm = (t: string) => t.slice(0, 5);
