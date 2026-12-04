import { weekdayOf } from "@/lib/time";

// Khung giờ dạy của coach (20270103000000_coach_hours.sql) — phần tính toán dùng chung server / client.
// Lịch dạy dạng lưới: đỏ = đang dạy, xám = khoá lịch (ngoài khung giờ dạy hoặc khoá theo ngày), trắng = trống.

export type CoachHour = { id: string; user_id: string; weekday: number; start_time: string; end_time: string };
export type CoachBlock = { id: string; user_id: string; day: string; start_time: string | null; end_time: string | null; note: string | null };
/** Một khoảng thời gian trong ngày, tính bằng phút từ 0:00. */
export type Span = [number, number];
/** Lịch của một coach để kiểm tra trống / bận: khung giờ dạy, khoá theo ngày, buổi đang dạy (ngày + giờ Việt Nam). */
export type CoachSchedule = {
  id: string;
  hours: { weekday: number; start: string; end: string }[];
  blocks: { day: string; start: string | null; end: string | null }[];
  busy: { day: string; start: string; end: string }[];
};

export const DAY_START = 5 * 60;
export const DAY_END = 24 * 60;

export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
export const minText = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Gộp các khoảng chồng / nối nhau, sắp theo giờ. */
export function mergeSpans(spans: Span[]): Span[] {
  const s = spans.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  const out: Span[] = [];
  for (const [a, b] of s) {
    const last = out.at(-1);
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else out.push([a, b]);
  }
  return out;
}

/**
 * Khoảng bị khoá của một coach trong ngày (trong [from, to]): ngoài khung giờ dạy của thứ đó (coach có khai báo khung nào thì mới tính —
 * chưa khai báo = trống cả ngày) + các khoá theo ngày.
 */
export function lockedSpans(s: Pick<CoachSchedule, "hours" | "blocks">, day: string, from = DAY_START, to = DAY_END): Span[] {
  const out: Span[] = [];
  if (s.hours.length > 0) {
    const open = mergeSpans(s.hours.filter((h) => h.weekday === weekdayOf(day)).map((h): Span => [toMin(h.start), toMin(h.end)]));
    let cur = from;
    for (const [a, b] of open) {
      if (a > cur) out.push([cur, Math.min(a, to)]);
      cur = Math.max(cur, b);
    }
    if (cur < to) out.push([cur, to]);
  }
  for (const b of s.blocks) if (b.day === day) out.push(b.start && b.end ? [toMin(b.start), toMin(b.end)] : [from, to]);
  return mergeSpans(out.map(([a, b]): Span => [Math.max(a, from), Math.min(b, to)]));
}

/** Khoảng giờ của một buổi; giờ kết thúc 00:00 (hết ngày) tính là 24:00. */
export const spanOf = (start: string, end: string): Span => {
  const a = toMin(start);
  const b = toMin(end);
  return [a, b <= a ? DAY_END : b];
};

const overlaps = (a: Span, b: Span) => a[0] < b[1] && b[0] < a[1];

/** Lý do coach không nhận được một buổi (ngày + giờ), hoặc null nếu trống. */
export function slotConflict(s: CoachSchedule, day: string, start: string, end: string): "khoa" | "day" | null {
  const span = spanOf(start, end);
  if (lockedSpans(s, day, 0, DAY_END).some((x) => overlaps(x, span))) return "khoa";
  if (s.busy.some((b) => b.day === day && overlaps(spanOf(b.start, b.end), span))) return "day";
  return null;
}

/** Coach trống ở mọi buổi đã chọn (Tạo khoá học chỉ cho chọn những coach này). */
export const freeForAll = (s: CoachSchedule, rows: { date: string; start: string; end: string }[]) =>
  rows.every((r) => slotConflict(s, r.date, r.start, r.end) == null);
