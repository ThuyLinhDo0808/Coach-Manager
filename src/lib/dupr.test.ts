import { describe, expect, it } from "vitest";
import { cleanDuprId, parseRoster } from "./dupr";

describe("cleanDuprId", () => {
  it("chuẩn hoá và kiểm tra", () => {
    expect(cleanDuprId(" yn9n 0g ")).toBe("YN9N0G");
    expect(cleanDuprId("")).toBeNull();
    expect(cleanDuprId("ab-12")).toBeUndefined();
    expect(cleanDuprId("ABC")).toBeUndefined();
  });
});

describe("parseRoster", () => {
  it("đọc file thành viên club DUPR", () => {
    const csv = '﻿duprId,name,email,singles,singlesReliability,doubles,doublesReliability\nyn9n0g,"Do L.",x***@y,NR,,3.456,80\nYN9N0G,Lặp,,,,4,\nbad-id,,,,,3,\nQQ11WW,B,,4.1,50,,';
    const r = parseRoster(csv);
    expect("rows" in r).toBe(true);
    if (!("rows" in r)) return;
    expect(r.duplicates).toBe(1);
    expect(r.rows).toEqual([
      { dupr_id: "YN9N0G", name: "Do L.", doubles: 3.456, doubles_rel: 80, singles: null, singles_rel: null },
      { dupr_id: "QQ11WW", name: "B", doubles: null, doubles_rel: null, singles: 4.1, singles_rel: 50 },
    ]);
  });
  it("báo lỗi khi không phải file DUPR", () => {
    expect(parseRoster("")).toEqual({ error: "File trống." });
    expect("error" in parseRoster("ten,sdt\nA,1")).toBe(true);
    expect(parseRoster("duprId,doubles\nx,3")).toEqual({ error: "Không thấy DUPR ID nào trong file." });
  });
});
