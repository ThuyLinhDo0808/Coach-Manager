import { vnDate, vnTime } from "@/lib/time";

/**
 * Giờ trống của coach (chủ sản phẩm 05/12/2026: không còn "lịch rảnh" riêng) = khung giờ dạy − khoá lịch − buổi đang dạy,
 * do database tính (`coach_free_times`). Mỗi khoảng ≥ 60 phút, đã bỏ giờ đã qua.
 */
export type FreeTime = { starts_at: string; ends_at: string };

const STEP = 30 * 60_000;

/** Khoảng trống gom theo ngày (giờ VN), tối đa `n` khoảng đầu tiên — để hiện thẻ ngày. */
export function firstWindows(free: FreeTime[], n: number): { date: string; from: string; to: string; starts_at: string }[] {
  return free.slice(0, n).map((f) => ({ date: vnDate(f.starts_at), from: vnTime(f.starts_at), to: vnDate(f.ends_at) === vnDate(f.starts_at) ? vnTime(f.ends_at) : "24:00", starts_at: f.starts_at }));
}

/** Các giờ bắt đầu chọn được (mỗi 30 phút, còn đủ `minutes` phút trong khoảng trống), tối đa `limit` giờ. */
export function startOptions(free: FreeTime[], minutes = 60, limit = 80): { iso: string; date: string; time: string }[] {
  const out: { iso: string; date: string; time: string }[] = [];
  for (const f of free) {
    const end = Date.parse(f.ends_at);
    let t = Math.ceil(Date.parse(f.starts_at) / STEP) * STEP;
    while (t + minutes * 60_000 <= end && out.length < limit) {
      const iso = new Date(t).toISOString();
      out.push({ iso, date: vnDate(iso), time: vnTime(iso) });
      t += STEP;
    }
    if (out.length >= limit) break;
  }
  return out;
}
