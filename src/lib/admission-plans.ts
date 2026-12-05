import { z } from "zod";
import { SPORT_KEYS } from "@/lib/sports";

/**
 * Lịch tuyển sinh (04/12/2026, chủ sản phẩm) — bảng `admission_plans` (20270101000000_admission_plans.sql).
 * Quản lý đào tạo soạn nháp ở Tuyển sinh › Lịch tuyển sinh, bấm "Đăng lên trang Academy" thì hiện ở mục
 * Tuyển sinh của academy.nexuszone.vn (máy chủ NexusZone đọc, `backend/src/services/coachManager.js`).
 * Đổi cột / dạng dòng lịch thì sửa cả bên đó.
 */
export type PlanRow = { date: string; start: string; end: string; course: string; size: string; venue: string; coach: string };
export type AdmissionPlan = {
  id: string;
  title: string;
  month: string;
  sport: string;
  intro: string | null;
  fee_note: string | null;
  hotline: string | null;
  image_url: string | null;
  rows: PlanRow[];
  status: "nhap" | "da-dang";
  published_at: string | null;
  updated_at: string;
};

export const PLAN_STATUS_LABEL = { nhap: "Nháp", "da-dang": "Đã đăng" } as const;

/**
 * Trạng thái hiển thị của một bài tuyển sinh (05/12/2026: công tắc "Đang tuyển sinh" nằm trong từng bài).
 * Bật = status "da-dang". Trang Academy chỉ hiện bài đang bật của tháng này trở đi, nên bài đang bật mà tháng đã qua
 * là "Đã hết hạn" (tự ẩn). Tắt sau khi đã từng đăng là "Đã đóng", chưa đăng lần nào là "Nháp".
 */
export function planState(p: Pick<AdmissionPlan, "status" | "month" | "published_at">, thisMonth: string): { label: string; tone: "good" | "warn" | "n" } {
  if (p.status === "da-dang") return p.month < thisMonth ? { label: "Đã hết hạn", tone: "warn" } : { label: "Đang tuyển sinh", tone: "good" };
  return p.published_at ? { label: "Đã đóng", tone: "n" } : { label: "Nháp", tone: "n" };
}
export const SIZE_OPTIONS = ["1:1", "1:2", "1:3", "1:4", "Lớp ghép"];
export const DEFAULT_FEE_NOTE = "Học phí: inbox hotline phòng tuyển sinh";

const WEEKDAYS = ["Chủ nhật", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];
/** "2026-12-07" → "Thứ 2" (theo lịch, không phụ thuộc múi giờ). */
export function weekdayOf(date: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return "";
  return WEEKDAYS[new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).getUTCDay()];
}
/** "2026-12" → "Tháng 12/2026". */
export const monthLabel = (month: string) => {
  const [y, m] = month.split("-");
  return y && m ? `Tháng ${Number(m)}/${y}` : month;
};
export const defaultTitle = (month: string, centre: string) => `${monthLabel(month)} ${centre} dự kiến tuyển sinh các khoá sau`;
/** Dòng lịch theo ngày rồi giờ. */
export const sortRows = (rows: PlanRow[]) => [...rows].sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));

const text = (max: number) => z.string().max(max, `Tối đa ${max} ký tự`).transform((v) => v.trim());
const nullText = (max: number) => text(max).transform((v) => v || null);
const hm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Giờ chưa đúng");

export const planRowSchema = z
  .object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Chọn ngày"),
    start: hm,
    end: hm,
    course: text(120).pipe(z.string().min(1, "Chọn chương trình học")),
    size: text(20),
    venue: text(160),
    coach: text(120),
  })
  .refine((r) => r.end > r.start, { path: ["end"], message: "Giờ kết thúc phải sau giờ bắt đầu" });

export const planSchema = z.object({
  id: z.string().uuid().or(z.literal("")).transform((v) => v || null),
  title: text(160).pipe(z.string().min(4, "Tiêu đề cần ít nhất 4 ký tự")),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Chọn tháng"),
  sport: z.enum(SPORT_KEYS).default("pickleball"),
  intro: nullText(1000),
  fee_note: nullText(300),
  hotline: nullText(30),
  image_url: z.string().trim().refine((v) => !v || /^https:\/\//.test(v), "Ảnh chưa đúng").transform((v) => v || null),
  rows: z.array(planRowSchema).max(60, "Tối đa 60 dòng"),
  status: z.enum(["nhap", "da-dang"]),
}).superRefine((v, ctx) => {
  if (v.status === "da-dang" && v.rows.length === 0) ctx.addIssue({ code: "custom", path: ["rows"], message: "Thêm ít nhất một dòng lịch rồi mới đăng" });
});
