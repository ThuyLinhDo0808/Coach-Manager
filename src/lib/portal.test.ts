import { describe, expect, it } from "vitest";
import { canReportAbsence, isLateNotice, packageLeft, portalError, skillProgress, youtubeId, coachLabel } from "./portal";

const H = 3_600_000;
const now = Date.parse("2026-12-01T00:00:00Z");
const at = (hours: number) => new Date(now + hours * H).toISOString();

describe("khu học viên", () => {
  it("số buổi còn lại", () => {
    expect(packageLeft({ sessions_total: 10, used: 3 })).toBe(7);
    expect(packageLeft({ sessions_total: 2, used: 5 })).toBe(0);
    expect(packageLeft({ sessions_total: null, used: 5 })).toBeNull();
  });
  it("báo nghỉ: tới giờ học vẫn báo được (quá hạn là báo muộn); đã điểm danh / huỷ thì không", () => {
    expect(canReportAbsence({ starts_at: at(48), status: "du-kien", attendance: null }, now)).toBe(true);
    expect(canReportAbsence({ starts_at: at(48), status: "du-kien", attendance: "bao-nghi" }, now)).toBe(true);
    expect(canReportAbsence({ starts_at: at(5), status: "du-kien", attendance: null }, now)).toBe(true);
    expect(canReportAbsence({ starts_at: at(5), status: "du-kien", attendance: "vang", late: true }, now)).toBe(true);
    expect(canReportAbsence({ starts_at: at(48), status: "huy", attendance: null }, now)).toBe(false);
    expect(canReportAbsence({ starts_at: at(48), status: "du-kien", attendance: "co-mat" }, now)).toBe(false);
    expect(canReportAbsence({ starts_at: at(-2), status: "da-day", attendance: null }, now)).toBe(false);
    expect(isLateNotice(at(5), 12, now)).toBe(true);
    expect(isLateNotice(at(48), 12, now)).toBe(false);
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
    expect(portalError("too_late")).toContain("đã bắt đầu");
    expect(portalError("code_invalid")).toContain("Mã liên kết");
    expect(portalError("lạ")).toContain("thử lại");
  });
});

describe("coachLabel", () => {
  it("thêm chữ Coach khi tên chưa có", () => {
    expect(coachLabel("Trung Muối")).toBe("Coach Trung Muối");
    expect(coachLabel("Coach Trung Muối")).toBe("Coach Trung Muối");
    expect(coachLabel("HLV Hưng")).toBe("HLV Hưng");
    expect(coachLabel(null)).toBe("");
  });
});
