import { describe, expect, it } from "vitest";
import { firstWindows, startOptions } from "./free-times";

const free = [
  { starts_at: "2030-01-07T01:10:00Z", ends_at: "2030-01-07T03:00:00Z" }, // 08:10–10:00 VN
  { starts_at: "2030-01-08T13:00:00Z", ends_at: "2030-01-08T14:00:00Z" }, // 20:00–21:00 VN
];

describe("free-times", () => {
  it("gom khoảng trống theo ngày giờ VN", () => {
    expect(firstWindows(free, 5)).toEqual([
      { date: "2030-01-07", from: "08:10", to: "10:00", starts_at: free[0].starts_at },
      { date: "2030-01-08", from: "20:00", to: "21:00", starts_at: free[1].starts_at },
    ]);
  });
  it("giờ bắt đầu làm tròn 30 phút và còn đủ thời lượng", () => {
    expect(startOptions(free, 60).map((o) => `${o.date} ${o.time}`)).toEqual(["2030-01-07 08:30", "2030-01-07 09:00", "2030-01-08 20:00"]);
    expect(startOptions(free, 90).map((o) => o.time)).toEqual(["08:30"]);
    expect(startOptions(free, 60, 1)).toHaveLength(1);
  });
});
