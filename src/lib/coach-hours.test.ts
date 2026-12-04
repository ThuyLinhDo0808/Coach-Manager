import { describe, expect, it } from "vitest";
import { freeForAll, lockedSpans, mergeSpans, slotConflict, type CoachSchedule } from "./coach-hours";

// 2026-12-07 là Thứ 2.
const base: CoachSchedule = { id: "c", hours: [], blocks: [], busy: [] };

describe("khung giờ dạy", () => {
  it("gộp khoảng chồng nhau", () => {
    expect(mergeSpans([[600, 700], [650, 800], [900, 960]])).toEqual([[600, 800], [900, 960]]);
  });
  it("chưa khai báo khung giờ = trống cả ngày", () => {
    expect(lockedSpans(base, "2026-12-07")).toEqual([]);
  });
  it("ngoài khung giờ dạy là khoá; thứ không khai báo khoá cả ngày", () => {
    const s = { ...base, hours: [{ weekday: 1, start: "17:00", end: "21:00" }] };
    expect(lockedSpans(s, "2026-12-07")).toEqual([[300, 1020], [1260, 1440]]);
    expect(lockedSpans(s, "2026-12-08")).toEqual([[300, 1440]]);
  });
  it("khoá theo ngày: cả ngày hoặc một khoảng", () => {
    expect(lockedSpans({ ...base, blocks: [{ day: "2026-12-07", start: null, end: null }] }, "2026-12-07")).toEqual([[300, 1440]]);
    expect(lockedSpans({ ...base, blocks: [{ day: "2026-12-07", start: "08:00", end: "10:00" }] }, "2026-12-07")).toEqual([[480, 600]]);
  });
  it("kiểm tra buổi: khoá, đang dạy, trống", () => {
    const s: CoachSchedule = { ...base, hours: [{ weekday: 1, start: "17:00", end: "21:00" }], busy: [{ day: "2026-12-07", start: "18:00", end: "19:30" }] };
    expect(slotConflict(s, "2026-12-07", "16:30", "18:00")).toBe("khoa");
    expect(slotConflict(s, "2026-12-07", "19:00", "20:30")).toBe("day");
    expect(slotConflict(s, "2026-12-07", "19:30", "21:00")).toBeNull();
    expect(freeForAll(s, [{ date: "2026-12-07", start: "19:30", end: "21:00" }, { date: "2026-12-14", start: "17:00", end: "18:00" }])).toBe(true);
    expect(freeForAll(s, [{ date: "2026-12-08", start: "17:00", end: "18:00" }])).toBe(false);
  });
});
