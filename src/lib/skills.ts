import { SKILLS, type Scores } from "@/lib/teaching";

// Tiến độ kỹ năng của học viên từ các lần chấm 1–5 trong nhận xét sau buổi (Quản lý › Học viên › Tiến độ kỹ năng).

export type SkillTrend = "tien-bo" | "dung-yen" | "giam" | "mot-lan" | "chua-cham";

export const TREND_LABEL: Record<SkillTrend, [string, string]> = {
  "tien-bo": ["Tiến bộ", "good"],
  "dung-yen": ["Đứng yên", "warn"],
  giam: ["Giảm", "bad"],
  "mot-lan": ["Mới chấm 1 lần", "n"],
  "chua-cham": ["Chưa chấm", "n"],
};

export type SkillSummary = {
  skills: { key: string; label: string; first: number | null; last: number | null }[];
  /** Trung bình điểm lần đầu / gần nhất của các kỹ năng đã chấm. */
  avgFirst: number | null;
  avgLast: number | null;
  delta: number | null;
  count: number;
  lastAt: string | null;
  trend: SkillTrend;
  /** Lần chấm gần nhất đã quá 30 ngày. */
  stale: boolean;
};

const round1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? round1(xs.reduce((a, b) => a + b, 0) / xs.length) : null);

/** Tóm tắt kỹ năng của một học viên. Tiến bộ / giảm khi điểm trung bình đổi từ 0,5 trở lên. */
export function summarizeSkills(feedback: { starts_at: string; scores: Scores }[], nowMs: number): SkillSummary {
  const rows = feedback
    .filter((f) => SKILLS.some(([k]) => typeof f.scores?.[k] === "number"))
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const skills = SKILLS.map(([key, label]) => {
    const vals = rows.map((f) => f.scores?.[key]).filter((v): v is number => typeof v === "number" && v >= 1 && v <= 5);
    return { key, label, first: vals[0] ?? null, last: vals.at(-1) ?? null };
  });
  const scored = skills.filter((s) => s.last != null);
  const avgFirst = avg(scored.map((s) => s.first!));
  const avgLast = avg(scored.map((s) => s.last!));
  const delta = avgFirst != null && avgLast != null ? round1(avgLast - avgFirst) : null;
  const lastAt = rows.at(-1)?.starts_at ?? null;
  const trend: SkillTrend =
    rows.length === 0 ? "chua-cham" : rows.length === 1 ? "mot-lan" : delta! >= 0.5 ? "tien-bo" : delta! <= -0.5 ? "giam" : "dung-yen";
  return { skills, avgFirst, avgLast, delta, count: rows.length, lastAt, trend, stale: lastAt != null && nowMs - new Date(lastAt).getTime() > 30 * 86_400_000 };
}
