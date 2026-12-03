import { describe, expect, it } from "vitest";
import { overlaps, renumberSessions } from "@/lib/teaching";

const mk = (id: string, seq: number, day: string, free = false) => ({
  id, seq, starts_at: `2026-12-${day}T23:00:00Z`, ends_at: `2026-12-${day}T23:59:00Z`, topic: `Nội dung ${seq}`, plan: null, is_free: free, status: "du-kien" as const, kind: "day" as const,
});

describe("renumberSessions", () => {
  it("dời buổi 1 ra sau cùng: thứ tự và nội dung giữ theo vị trí", () => {
    const list = [mk("a", 1, "05"), mk("b", 2, "08"), mk("c", 3, "10", true)];
    list[0] = { ...list[0], starts_at: "2026-12-30T23:00:00Z", ends_at: "2026-12-30T23:59:00Z" };
    const out = renumberSessions(list);
    expect(out).toEqual([
      { id: "b", seq: 1, topic: "Nội dung 1", plan: null, is_free: false },
      { id: "c", seq: 2, topic: "Nội dung 2", plan: null, is_free: false },
      { id: "a", seq: 3, topic: "Nội dung 3", plan: null, is_free: true },
    ]);
  });
  it("không đổi thứ tự thì không sửa gì; bỏ qua buổi huỷ", () => {
    const list = [mk("a", 1, "05"), { ...mk("x", 2, "06"), status: "huy" as const }, mk("b", 2, "08")];
    expect(renumberSessions(list)).toEqual([]);
  });
  it("overlaps", () => {
    expect(overlaps(mk("a", 1, "05"), mk("b", 1, "05"))).toBe(true);
    expect(overlaps(mk("a", 1, "05"), mk("b", 1, "06"))).toBe(false);
  });
});
