// Giá dạy (Cài đặt → Giá dạy): học phí mỗi buổi cho mỗi học viên theo Khoá học × Hình thức học × Thời lượng buổi.
// Lưu trong coaches.settings.teach_prices. Form Tạo lịch dạy đọc bảng này để tự điền học phí.
import { courtCost, type PriceRule } from "./venue-price";

export type TeachPrice = {
  program: string;
  format: string;
  minutes: number;
  /** Học phí 1 buổi cho 1 học viên (đồng). */
  price: number;
  /** Giá đã gồm tiền sân (mặc định với lớp ghép): học viên không phải trả thêm tiền sân. */
  court_included: boolean;
};

export const DURATIONS = [60, 90, 120, 150, 180];
export const durationLabel = (m: number) => (m % 60 === 0 ? `${m / 60} giờ` : `${Math.floor(m / 60)} giờ ${m % 60} phút`);

/** Đọc giá trị lưu trong database (bỏ dòng hỏng). */
export function readTeachPrices(raw: unknown): TeachPrice[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (r): r is TeachPrice =>
        r &&
        typeof r.program === "string" &&
        typeof r.format === "string" &&
        Number.isInteger(r.minutes) &&
        r.minutes >= 15 &&
        r.minutes <= 600 &&
        Number.isInteger(r.price) &&
        r.price >= 0,
    )
    .map((r) => ({ program: r.program, format: r.format, minutes: r.minutes, price: r.price, court_included: r.court_included === true }));
}

export const priceKey = (p: { program: string; format: string; minutes: number }) => `${p.program}|${p.format}|${p.minutes}`;

export function findTeachPrice(list: TeachPrice[], program: string, format: string, minutes: number): TeachPrice | null {
  return list.find((p) => p.program === program && p.format === format && p.minutes === minutes) ?? null;
}

/** Lỗi của bảng giá (null nếu hợp lệ). */
export function teachPricesError(list: TeachPrice[]): string | null {
  const seen = new Set<string>();
  for (const p of list) {
    if (!p.program || !p.format) return "Mỗi dòng cần chọn khoá học và hình thức học.";
    if (!Number.isInteger(p.minutes) || p.minutes < 15 || p.minutes > 600) return "Thời lượng mỗi buổi từ 15 đến 600 phút.";
    if (!Number.isInteger(p.price) || p.price <= 0) return "Nhập học phí mỗi buổi cho từng dòng.";
    const k = priceKey(p);
    if (seen.has(k)) return `Trùng dòng ${p.program} · ${p.format} · ${p.minutes} phút.`;
    seen.add(k);
  }
  return null;
}

/** Ưu đãi khi tạo lớp: không có, giảm % học phí, hoặc tặng thêm buổi (coach dạy miễn phí, học viên chỉ trả tiền sân). */
export type Offer = { kind: "none" } | { kind: "pct"; pct: number } | { kind: "free"; sessions: number };

export type Tuition = {
  perSession: number;
  /** Học phí khoá trước ưu đãi = học phí buổi × số buổi tính phí. */
  course: number;
  discount: number;
  /** Học phí sau ưu đãi (chưa gồm tiền sân). */
  total: number;
  /** Học phí 1 buổi sau giảm (đem chia tiền mỗi buổi). */
  perSessionNet: number;
  freeSessions: number;
};

/** Học phí cho 1 học viên. Làm tròn tới đồng. */
export function tuition(perSession: number, paidSessions: number, offer: Offer): Tuition {
  const p = Math.max(0, Math.round(perSession) || 0);
  const n = Math.max(0, Math.floor(paidSessions) || 0);
  const course = p * n;
  const pct = offer.kind === "pct" ? Math.min(100, Math.max(0, offer.pct)) : 0;
  const discount = Math.round((course * pct) / 100);
  const total = course - discount;
  return {
    perSession: p,
    course,
    discount,
    total,
    perSessionNet: n ? Math.floor(total / n) : 0,
    freeSessions: offer.kind === "free" ? Math.max(0, Math.floor(offer.sessions) || 0) : 0,
  };
}

/**
 * Tiền sân mỗi học viên trả cho cả khoá (mọi buổi, kể cả buổi tặng): tiền thuê 1 sân mỗi buổi theo bảng giá sân,
 * chia đều cho số học viên của hình thức học. Null khi sân chưa có bảng giá.
 */
export function courtShare(rules: PriceRule[], rows: { date: string; start: string; end: string }[], students: number): number | null {
  if (!rows.length) return 0;
  let total = 0;
  for (const r of rows) {
    const c = courtCost(rules, r.date, r.start, r.end);
    if (c == null) return null;
    total += c;
  }
  return Math.round(total / Math.max(1, students));
}
