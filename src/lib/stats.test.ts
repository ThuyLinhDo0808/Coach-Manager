import { describe, expect, it } from "vitest";
import { avgDuprGain, countBy, funnel, lastMonths, monthlyTotals, pct, retention, revenueBreakdown } from "./stats";

describe("thống kê", () => {
  it("phễu: bước sau tính cả bước trước", () => {
    const leads = [
      { id: "1", status: "moi" as const, contacted_at: null },
      { id: "2", status: "da-lien-he" as const, contacted_at: "x" },
      { id: "3", status: "hen-hoc-thu" as const, contacted_at: "x" },
      { id: "4", status: "da-chot" as const, contacted_at: "x" },
      { id: "5", status: "khong-thanh" as const, contacted_at: "x" },
    ];
    expect(funnel(leads, new Set(["5"])).map((f) => f.value)).toEqual([5, 4, 3, 1]);
  });
  it("tỷ lệ", () => {
    expect(pct(19, 46)).toBe(41);
    expect(pct(1, 0)).toBeNull();
  });
  it("chuỗi tháng và tổng theo tháng", () => {
    expect(lastMonths("2027-01", 3)).toEqual(["2026-11", "2026-12", "2027-01"]);
    const t = monthlyTotals(
      [
        { entry_date: "2026-11-03", kind: "thu", amount: 5 },
        { entry_date: "2026-11-20", kind: "chi", amount: 2 },
        { entry_date: "2026-12-01", kind: "thu", amount: 7 },
      ],
      ["2026-11", "2026-12"],
    );
    expect(t).toEqual([{ month: "2026-11", thu: 5, chi: 2 }, { month: "2026-12", thu: 7, chi: 0 }]);
  });
  it("đếm theo nguồn", () => {
    expect(countBy(["fb", "zalo", "fb", null], (x) => x)).toEqual([{ key: "fb", count: 2 }, { key: "zalo", count: 1 }]);
  });
  it("học tiếp và DUPR", () => {
    expect(retention([{ student_id: "a", status: "tot-nghiep" }, { student_id: "a", status: "dang-hoc" }, { student_id: "b", status: "dang-hoc" }, { student_id: "c", status: "nghi" }])).toEqual({ again: 1, base: 2 });
    expect(avgDuprGain([{ final_dupr: 3.4, start: 2.8 }, { final_dupr: 3.0, start: 2.6 }, { final_dupr: null, start: 3 }])).toBe(0.5);
    expect(avgDuprGain([])).toBeNull();
  });
});

describe("revenueBreakdown", () => {
  it("tính mỗi học viên × buổi một lần, chia theo khoá, hình thức, coach, mới / học tiếp", () => {
    const e = (s: string, st: string, en: string, kind: string, user: string | null, base = 100) => ({ session_id: s, student_id: st, enrollment_id: en, base_amount: base, party_kind: kind, party_user_id: user });
    const r = revenueBreakdown(
      [e("s1", "a", "e1", "coach", "c1"), e("s1", "a", "e1", "sale", "x"), e("s2", "b", "e3", "coach", "c2", 200), e("s2", "b", "e3", "co-dong", null, 200)],
      new Map([["s1", "k1"], ["s2", "k2"]]),
      [{ id: "k1", program: "Cơ bản", format: "1:1" }, { id: "k2", program: "Nâng cao", format: "1:2" }],
      [{ id: "e1", student_id: "a", created_at: "2026-10-01" }, { id: "e2", student_id: "b", created_at: "2026-09-01" }, { id: "e3", student_id: "b", created_at: "2026-11-01" }],
    );
    expect(r.byProgram).toEqual([{ key: "Nâng cao", value: 200 }, { key: "Cơ bản", value: 100 }]);
    expect(r.byFormat.map((x) => x.key)).toEqual(["1:1", "1:2"]);
    expect(r.byCoach).toEqual([{ key: "c2", value: 200 }, { key: "c1", value: 100 }]);
    expect([r.fresh, r.repeat, r.students, r.sessions]).toEqual([100, 200, 2, 2]);
  });
});
