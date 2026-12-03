// Chi phí đào tạo (Cài đặt → Chi phí đào tạo): học phí 1 giờ / học viên theo nhóm khoá học × hình thức lớp, các mục đã gồm,
// và chi phí dịch vụ báo giá thêm. Lưu trong coaches.settings.teach_prices / service_prices. Tạo lịch dạy đọc để tự điền học phí.
import { courtCost, type PriceRule } from "./venue-price";

/** Các mục có thể đã gồm trong học phí, hoặc báo giá thêm (Chi phí dịch vụ). */
export const SERVICES = [
  { key: "ball", label: "Bóng" },
  { key: "water", label: "Nước" },
  { key: "court", label: "Tiền sân" },
  { key: "picker", label: "Nhặt bóng" },
  { key: "assistant", label: "Trợ giảng" },
] as const;
export type ServiceKey = (typeof SERVICES)[number]["key"];
const SERVICE_KEYS = SERVICES.map((x) => x.key) as readonly string[];
export const serviceLabel = (k: string) => SERVICES.find((x) => x.key === k)?.label ?? k;

/**
 * Một mức chi phí đào tạo (Cài đặt › Chi phí đào tạo, 03/12/2026): áp cho nhiều khoá học cùng lúc (ví dụ Cơ bản + Sửa lỗi
 * cùng giá), theo hình thức lớp. Giá là học phí 1 giờ dạy cho 1 học viên; thời lượng mỗi buổi chọn khi tạo lịch dạy.
 */
export type TeachPrice = {
  programs: string[];
  format: string;
  /** Học phí 1 giờ cho 1 học viên (đồng). */
  price: number;
  /** Đã gồm trong học phí: bóng, nước, tiền sân, nhặt bóng, trợ giảng. */
  includes: ServiceKey[];
};

/** Chi phí dịch vụ (báo giá thêm khi khoá học không gồm mà học viên muốn dùng): đồng / buổi / học viên. Tiền sân trống = theo bảng giá sân. */
export type ServicePrices = Record<ServiceKey, number | null>;

export const DURATIONS = [60, 90, 120, 150, 180];
export const durationLabel = (m: number) => (m % 60 === 0 ? `${m / 60} giờ` : `${Math.floor(m / 60)} giờ ${m % 60} phút`);

/** Đọc giá trị lưu trong database (bỏ dòng hỏng). Nhận cả dạng cũ (1 khoá, giá theo buổi + phút, court_included). */
export function readTeachPrices(raw: unknown): TeachPrice[] {
  if (!Array.isArray(raw)) return [];
  const out: TeachPrice[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    if (!r || typeof r.format !== "string" || !Number.isInteger(r.price) || (r.price as number) < 0) continue;
    if (Array.isArray(r.programs)) {
      const programs = (r.programs as unknown[]).filter((x): x is string => typeof x === "string" && x.length > 0);
      const includes = (Array.isArray(r.includes) ? r.includes : []).filter((x): x is ServiceKey => typeof x === "string" && SERVICE_KEYS.includes(x));
      if (programs.length) out.push({ programs, format: r.format, price: r.price as number, includes });
    } else if (typeof r.program === "string") {
      const minutes = Number.isInteger(r.minutes) && (r.minutes as number) > 0 ? (r.minutes as number) : 60;
      out.push({ programs: [r.program], format: r.format, price: Math.round(((r.price as number) * 60) / minutes), includes: r.court_included === true ? ["court"] : [] });
    }
  }
  return out;
}

export function readServicePrices(raw: unknown): ServicePrices {
  const r = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(SERVICES.map((x) => [x.key, Number.isInteger(r[x.key]) && (r[x.key] as number) >= 0 ? (r[x.key] as number) : null])) as ServicePrices;
}

export function findTeachPrice(list: TeachPrice[], program: string, format: string): TeachPrice | null {
  return list.find((p) => p.format === format && p.programs.includes(program)) ?? null;
}

/** Học phí 1 buổi cho 1 học viên = học phí 1 giờ × thời lượng buổi. */
export const sessionPrice = (perHour: number, minutes: number) => Math.round((perHour * minutes) / 60);

/** Lỗi của bảng chi phí (null nếu hợp lệ). */
export function teachPricesError(list: TeachPrice[]): string | null {
  const seen = new Set<string>();
  for (const p of list) {
    if (!p.programs.length || !p.format) return "Mỗi dòng cần chọn ít nhất một khoá học và hình thức lớp.";
    if (!Number.isInteger(p.price) || p.price <= 0) return "Nhập học phí 1 giờ cho từng dòng.";
    for (const pr of p.programs) {
      const k = `${pr}|${p.format}`;
      if (seen.has(k)) return `${pr} · ${p.format} đang có ở hai dòng — mỗi khoá học và hình thức chỉ một mức giá.`;
      seen.add(k);
    }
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
