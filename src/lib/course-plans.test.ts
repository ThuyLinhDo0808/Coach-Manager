import { describe, expect, it } from "vitest";
import { fitLessons, pickPlan, planLabel, sortPlans } from "./course-plans";

describe("giáo án nhiều phiên bản", () => {
  const plans = [
    { sessions: 20, minutes: 120, audience: "moi" as const },
    { sessions: 10, minutes: 90, audience: "moi" as const },
    { sessions: 10, minutes: 120, audience: "the-thao" as const },
    { sessions: 10, minutes: 120, audience: "moi" as const },
  ];
  it("sắp xếp và đặt tên", () => {
    expect(sortPlans(plans).map(planLabel)[0]).toBe("10 buổi · 120 phút · Chưa chơi thể thao");
  });
  it("chọn giáo án khi mở lớp", () => {
    expect(pickPlan(plans, 10, 120)).toMatchObject({ sessions: 10, minutes: 120, audience: "moi" });
    expect(pickPlan(plans, 18, 120)).toMatchObject({ sessions: 20 });
    expect(pickPlan(plans, 10, 60)).toMatchObject({ sessions: 10, minutes: 120, audience: "moi" });
    expect(pickPlan([], 10, 120)).toBeNull();
  });
  it("cắt / thêm buổi", () => {
    expect(fitLessons([{ title: "Buổi 1", content: "A" }], 3).map((l) => l.title)).toEqual(["Buổi 1", "Buổi 2", "Buổi 3"]);
    expect(fitLessons([{ title: "B1", content: "A" }, { title: "B2", content: "B" }], 1)).toHaveLength(1);
  });
});
