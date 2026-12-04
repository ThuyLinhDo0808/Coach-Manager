import type { LedgerRow } from "@/lib/money";
import { shiftMonth } from "@/lib/money";
import type { Lead, LeadStatus } from "@/lib/types";

// Thứ tự các bước trong phễu: nhu cầu ở bước sau được coi là đã đi qua bước trước.
const RANK: Record<LeadStatus, number> = {
  moi: 0, "danh-sach-cho": 1, "khong-thanh": 1, "da-lien-he": 1, "hen-hoc-thu": 2, "cho-dong-tien": 2, "da-chot": 3,
};

/** Phễu chốt sale. `trialLeadIds`: các nhu cầu đã có buổi học thử (kể cả khi sau đó không thành). */
export function funnel(leads: Pick<Lead, "id" | "status" | "contacted_at">[], trialLeadIds: Set<string>) {
  const total = leads.length;
  const contacted = leads.filter((l) => RANK[l.status] >= 1 || l.contacted_at).length;
  const trial = leads.filter((l) => RANK[l.status] >= 2 || trialLeadIds.has(l.id)).length;
  const closed = leads.filter((l) => l.status === "da-chot").length;
  return [
    { label: "Nhu cầu mới", value: total },
    { label: "Đã liên hệ", value: contacted },
    { label: "Học thử / nhận offer", value: Math.min(trial, contacted) },
    { label: "Đã chốt", value: closed },
  ];
}

/** Tỷ lệ phần trăm, null khi mẫu số bằng 0. */
export const pct = (a: number, b: number): number | null => (b > 0 ? Math.round((a / b) * 100) : null);

/** Danh sách tháng "YYYY-MM" kết thúc ở `last`, dài `n` tháng, cũ → mới. */
export function lastMonths(last: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftMonth(last, i - n + 1));
}

export function monthlyTotals(rows: Pick<LedgerRow, "entry_date" | "kind" | "amount">[], months: string[]) {
  return months.map((m) => {
    const mine = rows.filter((r) => r.entry_date.startsWith(m));
    return {
      month: m,
      thu: mine.filter((r) => r.kind === "thu").reduce((s, r) => s + r.amount, 0),
      chi: mine.filter((r) => r.kind === "chi").reduce((s, r) => s + r.amount, 0),
    };
  });
}

/** Đếm theo nhóm, nhiều → ít. */
export function countBy<T>(items: T[], key: (x: T) => string | null | undefined): { key: string; count: number }[] {
  const map = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    if (k) map.set(k, (map.get(k) ?? 0) + 1);
  }
  return [...map].map(([k, count]) => ({ key: k, count })).sort((a, b) => b.count - a.count);
}

/** Học tiếp: trong số học viên đã có ít nhất một khoá, bao nhiêu người có từ hai khoá trở lên. */
export function retention(enrollments: { student_id: string; status: string }[]): { again: number; base: number } {
  const per = new Map<string, number>();
  for (const e of enrollments) if (e.status !== "nghi") per.set(e.student_id, (per.get(e.student_id) ?? 0) + 1);
  const counts = [...per.values()];
  return { again: counts.filter((n) => n >= 2).length, base: counts.length };
}

/** DUPR tăng trung bình sau một khoá (các khoá đã tốt nghiệp có DUPR cuối và học viên có DUPR đầu vào). */
export function avgDuprGain(grads: { final_dupr: number | null; start: number | null }[]): number | null {
  const gains = grads.filter((g) => g.final_dupr != null && g.start != null).map((g) => Number(g.final_dupr) - Number(g.start));
  return gains.length ? Math.round((gains.reduce((s, g) => s + g, 0) / gains.length) * 10) / 10 : null;
}

export const STAT_RANGES = [3, 6, 12];
/** Khoảng tháng của trang thống kê / báo cáo: n tháng gần nhất tính cả tháng này. */
export function statRange(raw: string | undefined, thisMonth: string) {
  const n = STAT_RANGES.includes(Number(raw)) ? Number(raw) : 6;
  const months = lastMonths(thisMonth, n);
  return { n, months, first: months[0], last: thisMonth };
}

/** Một dòng chia tiền (split_entries) — mỗi học viên × buổi có nhiều dòng (coach, sale, quỹ…) cùng base_amount. */
export type RevenueEntry = { session_id: string | null; student_id: string | null; enrollment_id: string | null; base_amount: number; party_kind: string; party_user_id: string | null };

/**
 * Doanh thu đã dạy chia theo nguồn (Thống kê › Doanh thu, 04/12/2026): theo khoá học, hình thức, coach đứng lớp,
 * học viên mới / học tiếp. Mỗi (buổi, học viên, đăng ký) tính một lần học phí (base_amount); coach đứng lớp lấy từ dòng phần coach.
 */
export function revenueBreakdown(
  entries: RevenueEntry[],
  sessionClass: Map<string, string | null>,
  classes: { id: string; program?: string | null; format?: string | null }[],
  enrollments: { id: string; student_id: string; created_at?: string | null }[],
) {
  const units = new Map<string, { amount: number; session: string | null; student: string | null; enrollment: string | null; coach: string | null }>();
  for (const e of entries) {
    const k = `${e.session_id}|${e.student_id}|${e.enrollment_id}`;
    const u = units.get(k) ?? { amount: Number(e.base_amount) || 0, session: e.session_id, student: e.student_id, enrollment: e.enrollment_id, coach: null };
    if (e.party_kind === "coach" && e.party_user_id) u.coach = e.party_user_id;
    units.set(k, u);
  }
  const cls = new Map(classes.map((c) => [c.id, c]));
  const enr = new Map(enrollments.map((e) => [e.id, e]));
  // Đăng ký "học tiếp": học viên đã có đăng ký khác tạo trước đó.
  const again = (id: string | null) => {
    const e = id ? enr.get(id) : undefined;
    if (!e?.created_at) return false;
    return enrollments.some((o) => o.id !== e.id && o.student_id === e.student_id && (o.created_at ?? "") < e.created_at!);
  };
  const add = (m: Map<string, number>, k: string, v: number) => m.set(k, (m.get(k) ?? 0) + v);
  const byProgram = new Map<string, number>();
  const byFormat = new Map<string, number>();
  const byCoach = new Map<string, number>();
  let fresh = 0;
  let repeat = 0;
  const students = new Set<string>();
  const sessions = new Set<string>();
  for (const u of units.values()) {
    const c = u.session ? cls.get(sessionClass.get(u.session) ?? "") : undefined;
    add(byProgram, c?.program ?? "Khác", u.amount);
    add(byFormat, c?.format ?? "Khác", u.amount);
    add(byCoach, u.coach ?? "", u.amount);
    if (again(u.enrollment)) repeat += u.amount;
    else fresh += u.amount;
    if (u.student) students.add(u.student);
    if (u.session) sessions.add(u.session);
  }
  const sorted = (m: Map<string, number>) => [...m.entries()].map(([key, value]) => ({ key, value })).sort((a, b) => b.value - a.value);
  return { byProgram: sorted(byProgram), byFormat: sorted(byFormat).sort((a, b) => a.key.localeCompare(b.key)), byCoach: sorted(byCoach), fresh, repeat, students: students.size, sessions: sessions.size };
}
