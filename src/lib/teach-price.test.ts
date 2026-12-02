import { describe, expect, it } from "vitest";
import { courtShare, readTeachPrices, teachPricesError, tuition } from "./teach-price";

describe("giá dạy", () => {
  it("tính học phí, giảm %, tặng buổi", () => {
    expect(tuition(500_000, 8, { kind: "none" })).toMatchObject({ course: 4_000_000, discount: 0, total: 4_000_000, perSessionNet: 500_000 });
    expect(tuition(500_000, 8, { kind: "pct", pct: 10 })).toMatchObject({ discount: 400_000, total: 3_600_000, perSessionNet: 450_000 });
    expect(tuition(500_000, 8, { kind: "free", sessions: 2 })).toMatchObject({ total: 4_000_000, freeSessions: 2 });
  });
  it("chia tiền sân cho số học viên", () => {
    const rules = [{ days: "t2-t6" as const, from: "05:00", to: "22:00", price: 200_000 }];
    // 2026-12-02 là thứ Tư; 90 phút = 300.000đ / sân, 2 buổi, 2 học viên
    expect(courtShare(rules, [{ date: "2026-12-02", start: "18:00", end: "19:30" }, { date: "2026-12-03", start: "18:00", end: "19:30" }], 2)).toBe(300_000);
    expect(courtShare([], [{ date: "2026-12-02", start: "18:00", end: "19:30" }], 1)).toBeNull();
  });
  it("đọc và kiểm tra bảng giá", () => {
    const list = readTeachPrices([{ program: "Cơ bản", format: "1:1", minutes: 90, price: 500000 }, { bad: 1 }]);
    expect(list).toEqual([{ program: "Cơ bản", format: "1:1", minutes: 90, price: 500000, court_included: false }]);
    expect(teachPricesError([...list, ...list])).toMatch(/Trùng/);
    expect(teachPricesError(list)).toBeNull();
  });
});
