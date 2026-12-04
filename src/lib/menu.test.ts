import { describe, expect, it } from "vitest";
import { activeChild, COACH_MENU, menuFor, MENU } from "./menu";
import { permsFor, rolesInZone, zonesFor } from "./permissions";

describe("menu", () => {
  it("mục con đang mở: trang chi tiết và tiền tố dài nhất", () => {
    expect(activeChild("/quan-ly")?.child.label).toBe("Tổng quan");
    expect(activeChild("/quan-ly/lich-day")?.child.label).toBe("Lịch dạy");
    expect(activeChild("/quan-ly/lich-day/gio-ranh")?.child.label).toBe("Lịch dạy");
    expect(activeChild("/quan-ly/lich-day/tao")?.child.label).toBe("Tạo khoá học");
    expect(activeChild("/quan-ly/lich-day/123e4567-e89b-12d3-a456-426614174000")?.child.label).toBe("Lịch dạy");
    expect(activeChild("/quan-ly/lich-day/diem-danh")?.child.label).toBe("Lịch dạy");
    expect(activeChild("/quan-ly/cai-dat/mau-khoa")?.group.key).toBe("lop");
    expect(activeChild("/quan-ly/noi-dung")?.child.label).toBe("Video");
    expect(activeChild("/quan-ly/bai-viet")?.group.label).toBe("Thư viện giảng dạy");
    expect(activeChild("/quan-ly/bai-viet")?.child.label).toBe("Bài viết");
    expect(activeChild("/quan-ly/giao-an")?.child.label).toBe("Giáo án");
  });
  it("trợ giảng không thấy sổ tài chính, tuyển sinh, học viên; chỉ thấy tiền của mình", () => {
    const perms = permsFor(["tro-giang"]);
    const menu = menuFor((p) => perms.includes(p));
    const keys = menu.map((g) => g.key);
    // Trợ giảng làm việc ở khu Coach: có Lịch dạy của mình; khu Quản lý chỉ còn Lịch dạy toàn trung tâm (quyền quản lý).
    expect(menuFor((p) => perms.includes(p), COACH_MENU).map((g) => g.key)).toContain("lich");
    expect(keys).not.toContain("lich");
    expect(menu.find((g) => g.key === "tai-chinh")?.children.map((c) => c.label)).toEqual(["Thu nhập của tôi"]);
    expect(keys).not.toContain("tuyen-sinh");
    expect(keys).not.toContain("hoc-vien");
  });
  it("nhiều vai trò: quyền là hợp các vai trò", () => {
    const perms = permsFor(["sale", "coach"]);
    expect(perms).toContain("tuyen-sinh");
    expect(perms).toContain("lich-cua-toi");
    expect(perms).not.toContain("tai-chinh");
  });
  it("Quản lý đào tạo thấy mọi nhóm", () => {
    const perms = permsFor(["chu"]);
    expect(menuFor((p) => perms.includes(p)).length).toBe(MENU.length);
  });
  it("khu Coach: mục con đang mở và menu của trợ giảng", () => {
    expect(activeChild("/coach", COACH_MENU)?.child.label).toBe("Hôm nay");
    expect(activeChild("/coach/lich-day/123e4567-e89b-12d3-a456-426614174000", COACH_MENU)?.group.key).toBe("lich");
    expect(activeChild("/coach/hoc-vien/123e4567-e89b-12d3-a456-426614174000", COACH_MENU)?.child.label).toBe("Học viên lớp tôi");
    const perms = permsFor(["tro-giang"]);
    const keys = menuFor((p) => perms.includes(p), COACH_MENU).map((g) => g.key);
    expect(keys).toEqual(["tong-quan", "lich", "ho-so", "tai-chinh"]);
  });
  it("chia khu theo vai trò: trợ giảng vào Coach, sale vào Quản lý, quản lý kiêm coach vào cả hai", () => {
    expect(zonesFor(["tro-giang"]).map((z) => z.value)).toEqual(["coach"]);
    expect(zonesFor(["sale"]).map((z) => z.value)).toEqual(["quan-ly"]);
    expect(zonesFor(["chu", "coach"]).map((z) => z.value)).toEqual(["quan-ly", "coach"]);
    expect(rolesInZone(["chu", "coach"], "coach")).toEqual(["coach"]);
    const salePerms = permsFor(rolesInZone(["sale", "coach"], "quan-ly"));
    expect(menuFor((p) => salePerms.includes(p)).map((g) => g.key)).toEqual(["tong-quan", "tuyen-sinh", "tai-chinh", "tin-nhan"]);
  });
});
