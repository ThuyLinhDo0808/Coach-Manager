import { describe, expect, it } from "vitest";
import { defaultTitle, planSchema, sortRows, weekdayOf } from "./admission-plans";

const row = { date: "2026-12-07", start: "18:00", end: "20:00", course: "Cơ bản", size: "1:4", venue: "Sân A", coach: "Coach A" };
const base = { id: "", title: "Tháng 12/2026 tuyển sinh", month: "2026-12", sport: "pickleball", intro: "", fee_note: "Học phí: inbox hotline", hotline: "", image_url: "", rows: [row], status: "nhap" };

describe("lịch tuyển sinh", () => {
  it("thứ theo ngày", () => {
    expect(weekdayOf("2026-12-07")).toBe("Thứ 2");
    expect(weekdayOf("2026-12-13")).toBe("Chủ nhật");
    expect(weekdayOf("")).toBe("");
  });
  it("tiêu đề mặc định và xếp dòng theo ngày, giờ", () => {
    expect(defaultTitle("2026-12", "NexusZone")).toBe("Tháng 12/2026 NexusZone dự kiến tuyển sinh các khoá sau");
    const r = sortRows([{ ...row, date: "2026-12-09" }, { ...row, start: "06:00", end: "07:00" }, row]);
    expect(r.map((x) => `${x.date} ${x.start}`)).toEqual(["2026-12-07 06:00", "2026-12-07 18:00", "2026-12-09 18:00"]);
  });
  it("kiểm tra form: nháp được để trống lịch, đăng thì cần ít nhất một dòng; giờ kết thúc sau giờ bắt đầu", () => {
    expect(planSchema.safeParse({ ...base, rows: [] }).success).toBe(true);
    expect(planSchema.safeParse({ ...base, rows: [], status: "da-dang" }).success).toBe(false);
    const bad = planSchema.safeParse({ ...base, rows: [{ ...row, end: "17:00" }] });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0].path.join(".")).toBe("rows.0.end");
    const ok = planSchema.parse({ ...base, status: "da-dang" });
    expect(ok.id).toBeNull();
    expect(ok.intro).toBeNull();
    expect(ok.image_url).toBeNull();
  });
});
