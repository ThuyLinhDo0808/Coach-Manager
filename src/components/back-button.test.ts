import { describe, expect, it } from "vitest";
import { parentPath } from "./back-button";

describe("parentPath", () => {
  it("lên trang cha theo đường dẫn", () => {
    expect(parentPath("/quan-ly/lich-day/tao")).toBe("/quan-ly/lich-day");
    expect(parentPath("/quan-ly/khoa-hoc/abc/")).toBe("/quan-ly/khoa-hoc");
    expect(parentPath("/hoc-vien/giang-vien/trung-muoi")).toBe("/hoc-vien/giang-vien");
    expect(parentPath("/coach/lich-day")).toBe("/coach");
  });
  it("không lên quá gốc của khu", () => {
    expect(parentPath("/quan-ly")).toBe("/quan-ly");
  });
});
