import { describe, expect, it } from "vitest";
import { classPhase } from "./teaching";

const now = Date.parse("2026-12-03T12:00:00Z");
const past = { status: "du-kien", starts_at: "2026-12-01T10:00:00Z", ends_at: "2026-12-01T12:00:00Z" };
const future = { status: "du-kien", starts_at: "2026-12-10T10:00:00Z", ends_at: "2026-12-10T12:00:00Z" };

describe("classPhase", () => {
  it("chưa tới buổi đầu là Sắp diễn ra, đã học buổi đầu là Đang diễn ra", () => {
    expect(classPhase("sap-dien-ra", [future], now)).toBe("sap-dien-ra");
    expect(classPhase("dang-dien-ra", [future], now)).toBe("sap-dien-ra");
    expect(classPhase("sap-dien-ra", [past, future], now)).toBe("dang-dien-ra");
    expect(classPhase("dang-dien-ra", [], now)).toBe("sap-dien-ra");
  });
  it("qua hết các buổi là Đã kết thúc (buổi huỷ không tính)", () => {
    expect(classPhase("dang-dien-ra", [past, { status: "huy", starts_at: future.starts_at, ends_at: future.ends_at }], now)).toBe("da-ket-thuc");
  });
  it("Đã huỷ / Đã kết thúc chọn tay giữ nguyên", () => {
    expect(classPhase("huy", [future], now)).toBe("huy");
    expect(classPhase("da-ket-thuc", [future], now)).toBe("da-ket-thuc");
  });
});
