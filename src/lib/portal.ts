import { SKILLS, type Scores } from "@/lib/teaching";

// Phép tính dùng chung của khu học viên (không đụng database, có test).

/** Còn mấy buổi trong gói (gói trả theo buổi thì null). */
export const packageLeft = (p: { sessions_total: number | null; used: number }) =>
  p.sessions_total == null ? null : Math.max(p.sessions_total - p.used, 0);

/** Hạn chót báo nghỉ của một buổi (ms). */
export const absenceDeadline = (startsAt: string, noticeHours: number) => new Date(startsAt).getTime() - noticeHours * 3_600_000;

/** Buổi này học viên còn tự báo nghỉ được không (tới giờ học; quá hạn thì là báo muộn). */
export function canReportAbsence(s: { starts_at: string; status: string; attendance: string | null; late?: boolean }, now: number) {
  if (s.status === "huy" || new Date(s.starts_at).getTime() <= now) return false;
  return !s.attendance || s.attendance === "bao-nghi" || Boolean(s.late);
}

/** Báo nghỉ lúc này có bị tính là báo muộn (quá hạn ở Quy định lớp học) không. */
export const isLateNotice = (startsAt: string, noticeHours: number, now: number) => now > absenceDeadline(startsAt, noticeHours);

export type SkillRow = { key: string; label: string; first: number | null; latest: number | null; points: number[] };

/** Tiến độ từng kỹ năng theo nhận xét (cũ → mới): điểm đầu, điểm gần nhất, chuỗi điểm. */
export function skillProgress(feedback: { starts_at: string; scores: Scores }[]): SkillRow[] {
  const ordered = [...feedback].sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  return SKILLS.map(([key, label]) => {
    const points = ordered.map((f) => f.scores?.[key]).filter((v): v is number => typeof v === "number" && v >= 1 && v <= 5);
    return { key, label, first: points[0] ?? null, latest: points.at(-1) ?? null, points };
  });
}

/** Mã video YouTube từ link (youtu.be, youtube.com/watch, /shorts, /embed); không phải YouTube thì null. */
export function youtubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}

/** Câu báo lỗi cho học viên từ mã lỗi của database. */
export function portalError(message: string): string {
  if (message.includes("too_late")) return "Buổi học đã bắt đầu, không báo nghỉ được nữa. Bạn nhắn trực tiếp coach nhé.";
  if (message.includes("already_marked")) return "Buổi này đã được điểm danh, không báo nghỉ được nữa.";
  if (message.includes("session_not_found")) return "Không tìm thấy buổi học này trong lịch của bạn.";
  if (message.includes("not_linked")) return "Tài khoản chưa đăng nhập bằng NexusZone.";
  if (message.includes("code_invalid")) return "Mã liên kết không đúng, đã dùng hoặc đã hết hạn. Bạn xin trung tâm mã mới nhé.";
  if (message.includes("already_linked")) return "Tài khoản của bạn đã gắn với một hồ sơ học viên khác ở trung tâm này.";
  return "Chưa làm được, bạn thử lại sau nhé.";
}

/** "Coach <tên>" cho người dạy; tên đã có chữ Coach / HLV ở đầu thì giữ nguyên (tránh "Coach Coach Trung Muối"). */
export const coachLabel = (name: string | null | undefined): string => {
  const n = (name ?? "").trim();
  return !n ? "" : /^(coach|hlv)\b/i.test(n) ? n : `Coach ${n}`;
};

/** Đánh giá khoá học của học viên (my_student_reviews, migration 20261224000000). */
export type MyReview = {
  enrollment_id: string;
  venue_stars: number | null;
  coach_stars: number | null;
  course_stars: number | null;
  comment: string | null;
  feedback: string | null;
};
