import { describe, expect, it } from "vitest";
import { canReportAbsence, packageLeft, portalError, skillProgress, youtubeId } from "./portal";

const H = 3_600_000;
const now = Date.parse("2026-12-01T00:00:00Z");
const at = (hours: number) => new Date(now + hours * H).toISOString();

describe("khu học viên", () => {
  it("số buổi còn lại", () => {
    expect(packageLeft({ sessions_total: 10, used: 3 })).toBe(7);
    expect(packageLeft({ sessions_total: 2, used: 5 })).toBe(0);
    expect(packageLeft({ sessions_total: null, used: 5 })).toBeNull();
  });
  it("báo nghỉ: trước hạn được, quá hạn / đã điểm danh / huỷ thì không", () => {
    expect(canReportAbsence({ starts_at: at(48), status: "du-kien", attendance: null }, 12, now)).toBe(true);
    expect(canReportAbsence({ starts_at: at(48), status: "du-kien", attendance: "bao-nghi" }, 12, now)).toBe(true);
    expect(canReportAbsence({ starts_at: at(5), status: "du-kien", attendance: null }, 12, now)).toBe(false);
    expect(canReportAbsence({ starts_at: at(48), status: "huy", attendance: null }, 12, now)).toBe(false);
    expect(canReportAbsence({ starts_at: at(48), status: "du-kien", attendance: "co-mat" }, 12, now)).toBe(false);
    expect(canReportAbsence({ starts_at: at(-2), status: "da-day", attendance: null }, 0, now)).toBe(false);
  });
  it("tiến độ kỹ năng: điểm đầu và gần nhất theo thứ tự buổi", () => {
    const rows = skillProgress([
      { starts_at: "2026-11-20T10:00:00Z", scores: { dink: 4, volley: 3 } },
      { starts_at: "2026-11-10T10:00:00Z", scores: { dink: 2 } },
      { starts_at: "2026-11-15T10:00:00Z", scores: { dink: 9 } },
    ]);
    const dink = rows.find((r) => r.key === "dink")!;
    expect(dink).toMatchObject({ first: 2, latest: 4, points: [2, 4] });
    expect(rows.find((r) => r.key === "giao_bong")).toMatchObject({ first: null, latest: null });
  });
  it("mã YouTube từ link", () => {
    expect(youtubeId("https://youtu.be/abcdefghijk")).toBe("abcdefghijk");
    expect(youtubeId("https://www.youtube.com/watch?t=3&v=abcdefghijk")).toBe("abcdefghijk");
    expect(youtubeId("https://youtube.com/shorts/abcdefghijk")).toBe("abcdefghijk");
    expect(youtubeId("https://drive.google.com/file/x")).toBeNull();
  });
  it("câu báo lỗi", () => {
    expect(portalError("too_late", 24)).toContain("24 giờ");
    expect(portalError("code_invalid")).toContain("Mã liên kết");
    expect(portalError("lạ")).toContain("thử lại");
  });
});
