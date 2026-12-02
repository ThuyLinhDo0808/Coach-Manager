// Thông tin hình thức lớp (Lớp & khoá học › Lớp, 02/12/2026): 1:1, 1:2, 1:3, 1:4 — sĩ số cố định theo tên,
// trung tâm điền mô tả, dành cho ai và ghi chú. Lưu ở coaches.settings.class_formats.
import { FORMATS } from "./teaching";

export type ClassFormatInfo = { value: string; summary: string; audience: string; note: string };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Đủ 4 hình thức theo thứ tự, ô trống nếu chưa điền. */
export function readClassFormats(raw: unknown): ClassFormatInfo[] {
  const list = Array.isArray(raw) ? (raw as Record<string, unknown>[]) : [];
  return FORMATS.map((f) => {
    const r = list.find((x) => x && x.value === f.value) ?? {};
    return { value: f.value, summary: text(r.summary, 300), audience: text(r.audience, 200), note: text(r.note, 300) };
  });
}
