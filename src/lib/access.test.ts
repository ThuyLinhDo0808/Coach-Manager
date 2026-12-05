import { describe, expect, it } from "vitest";
import { canOpen } from "./access";
import { permsFor, type Role } from "./permissions";

const who = (base: string, roles: Role[]) => ({ base, roles, perms: permsFor(roles) });

describe("canOpen — không hiện link tới trang không vào được", () => {
  it("trợ giảng: không có trang học viên / lớp / dời buổi, vẫn vào buổi dạy và tin nhắn", () => {
    const tg = who("/coach", ["tro-giang"]);
    expect(canOpen(tg, "/coach/hoc-vien")).toBe(false);
    expect(canOpen(tg, "/coach/hoc-vien/abc")).toBe(false);
    expect(canOpen(tg, "/coach/khoa-hoc/abc")).toBe(false);
    expect(canOpen(tg, "/coach/lich-day/abc")).toBe(true);
    expect(canOpen(tg, "/coach/lich-day/cua-toi")).toBe(true);
    expect(canOpen(tg, "/coach/tin-nhan")).toBe(true);
  });
  it("sale: tuyển sinh được, học viên / lịch trung tâm / buổi dạy thì không", () => {
    const sale = who("/quan-ly", ["sale"]);
    expect(canOpen(sale, "/quan-ly/nhu-cau?id=1")).toBe(true);
    expect(canOpen(sale, "/quan-ly/hoc-vien/x")).toBe(false);
    expect(canOpen(sale, "/quan-ly/lich-day")).toBe(false);
    expect(canOpen(sale, "/quan-ly/lich-day/x")).toBe(false);
    expect(canOpen(sale, "/quan-ly/lich-tuyen-sinh")).toBe(false);
  });
  it("quản lý đào tạo mở được mọi trang; link ngoài khu luôn được", () => {
    const chu = who("/quan-ly", ["chu"]);
    for (const h of ["/quan-ly/hoc-vien", "/quan-ly/lich-day/tao", "/quan-ly/cai-dat/san", "/quan-ly/tai-chinh/chi-tra"]) expect(canOpen(chu, h)).toBe(true);
    expect(canOpen(who("/coach", ["tro-giang"]), "https://academy.nexuszone.vn")).toBe(true);
  });
});
