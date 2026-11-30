import { describe, expect, it } from "vitest";
import { summarizeSkills } from "./skills";

const now = Date.parse("2026-12-01T00:00:00Z");

describe("tiến độ kỹ năng", () => {
  it("chưa chấm, chấm 1 lần", () => {
    expect(summarizeSkills([], now).trend).toBe("chua-cham");
    expect(summarizeSkills([{ starts_at: "2026-11-20T10:00:00Z", scores: { dink: 3 } }], now)).toMatchObject({ trend: "mot-lan", count: 1, avgLast: 3 });
  });
  it("tiến bộ khi trung bình tăng từ 0,5; bỏ buổi không chấm điểm", () => {
    const s = summarizeSkills(
      [
        { starts_at: "2026-11-25T10:00:00Z", scores: { dink: 4, volley: 3 } },
        { starts_at: "2026-11-01T10:00:00Z", scores: { dink: 2, volley: 3 } },
        { starts_at: "2026-11-10T10:00:00Z", scores: {} },
      ],
      now,
    );
    expect(s).toMatchObject({ count: 2, avgFirst: 2.5, avgLast: 3.5, delta: 1, trend: "tien-bo", stale: false });
    expect(s.skills.find((k) => k.key === "dink")).toMatchObject({ first: 2, last: 4 });
    expect(s.skills.find((k) => k.key === "giao_bong")).toMatchObject({ first: null, last: null });
  });
  it("đứng yên, giảm, lâu chưa chấm", () => {
    const flat = summarizeSkills([{ starts_at: "2026-09-01T10:00:00Z", scores: { dink: 3 } }, { starts_at: "2026-10-01T10:00:00Z", scores: { dink: 3 } }], now);
    expect(flat).toMatchObject({ trend: "dung-yen", stale: true });
    expect(summarizeSkills([{ starts_at: "2026-11-01T10:00:00Z", scores: { dink: 4 } }, { starts_at: "2026-11-20T10:00:00Z", scores: { dink: 3 } }], now).trend).toBe("giam");
  });
});
