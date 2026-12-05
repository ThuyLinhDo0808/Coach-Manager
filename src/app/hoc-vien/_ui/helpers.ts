import { addDays } from "@/lib/time";

export const MONTHS = ["", "Th1", "Th2", "Th3", "Th4", "Th5", "Th6", "Th7", "Th8", "Th9", "Th10", "Th11", "Th12"];
export const WEEKDAYS = ["", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];

/** Thứ trong tuần của một ngày "YYYY-MM-DD": 1 = Thứ 2 … 7 = Chủ nhật. */
export const weekdayOf = (date: string) => ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;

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
