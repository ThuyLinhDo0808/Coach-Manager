import { addDays, addMinutes, vnIso, weekdayOf } from "@/lib/time";

export type ClassStatus = "sap-dien-ra" | "dang-dien-ra" | "da-ket-thuc" | "huy";
/** Trạng thái chọn được (03/12/2026): gộp "Sắp diễn ra" vào "Đang diễn ra" — mã sap-dien-ra cũ chỉ còn để đọc dữ liệu. */
export const CLASS_STATUSES: { value: ClassStatus; label: string }[] = [
  { value: "dang-dien-ra", label: "Đang diễn ra" },
  { value: "da-ket-thuc", label: "Đã kết thúc" },
  { value: "huy", label: "Đã huỷ" },
];

/**
 * Trạng thái hiển thị của một lớp: Đã huỷ / Đã kết thúc (chọn tay, hoặc đã qua hết các buổi) / Sắp diễn ra (chưa tới buổi đầu) / Đang diễn ra.
 * `sessions`: các buổi của lớp (bỏ qua buổi huỷ).
 */
export function classPhase(
  status: ClassStatus,
  sessions: { status: string; starts_at?: string; ends_at: string }[],
  now: number,
): "sap-dien-ra" | "dang-dien-ra" | "da-ket-thuc" | "huy" {
  if (status === "huy") return "huy";
  if (status === "da-ket-thuc") return "da-ket-thuc";
  const live = sessions.filter((s) => s.status !== "huy");
  if (live.length > 0 && live.every((s) => s.status === "da-day" || new Date(s.ends_at).getTime() < now)) return "da-ket-thuc";
  // Chưa tới buổi đầu (03/12/2026): Sắp diễn ra — "Đang diễn ra" chỉ là khoá đã bắt đầu học.
  if (live.every((s) => s.status !== "da-day" && s.starts_at && new Date(s.starts_at).getTime() > now)) return "sap-dien-ra";
  return "dang-dien-ra";
}
/** Các nhóm hiển thị của lớp (tính theo lịch buổi, không chọn tay). */
export const CLASS_PHASES = [
  { value: "dang-dien-ra", label: "Đang diễn ra" },
  { value: "sap-dien-ra", label: "Sắp diễn ra" },
  { value: "da-ket-thuc", label: "Đã kết thúc" },
  { value: "huy", label: "Đã huỷ" },
] as const;
export const CLASS_KINDS = [
  { value: "lop", label: "Lớp cố định" },
  { value: "kem-1-1", label: "Kèm 1-1" },
  { value: "buoi-le", label: "Lịch dạy lẻ" },
] as const;
/** Loại lịch khi tạo mới (02/12/2026: bỏ "Kèm 1-1" — học 1 kèm 1 chọn ở Hình thức học). */
export const NEW_CLASS_KINDS = CLASS_KINDS.filter((k) => k.value !== "kem-1-1");

/** Khoá học (chương trình) của trung tâm — dùng để ghép mã lớp; cài đặt ở Đào tạo › Khoá học (02/12/2026). */
export const PROGRAMS = ["Cơ bản", "Sửa lỗi", "Nâng cao", "Lớp học ghép", "Lớp luyện cú quả", "Lớp luyện đánh giải", "Lớp Kids"] as const;
/** Khoá học đã gồm tiền sân trong học phí (trung tâm trả sân). */
export const GHEP_PROGRAM = "Lớp học ghép";
/** Hình thức lớp: số học viên / 1 coach; size lớp; học phí theo Đào tạo › Chi phí đào tạo. ("ghep" cũ chỉ còn để đọc lớp đã tạo.) */
export const FORMATS = [
  { value: "1:1", label: "1:1", max: 1 },
  { value: "1:2", label: "1:2", max: 2 },
  { value: "1:3", label: "1:3", max: 3 },
  { value: "1:4", label: "1:4", max: 4 },
] as const;
export const formatLabel = (v: string | null | undefined) => FORMATS.find((f) => f.value === v)?.label ?? (v === "ghep" ? "Lớp ghép" : null);
/** Mã lớp: "Cơ bản_1:1_K01". */
export function classCode(program: string, format: string, no: number): string {
  return `${program}_${formatLabel(format) ?? format}_K${String(no).padStart(2, "0")}`;
}

export type ClassRow = {
  id: string;
  course_id: string | null;
  title: string;
  kind: "lop" | "kem-1-1" | "buoi-le";
  venue_id: string | null;
  schedule_text: string | null;
  start_date: string | null;
  max_students: number | null;
  price: number | null;
  is_recruiting: boolean;
  status: ClassStatus;
  created_at: string;
  main_coach_id: string | null;
  assistant_id: string | null;
  /** Lớp đặc thù: trung tâm chịu tiền sân / bóng. */
  center_pays_court: boolean;
  /** Khoá học, hình thức học, số thứ tự (20261217000000_class_code.sql). */
  program?: string | null;
  format?: string | null;
  code_no?: number | null;
  /** Học phí theo buổi, số buổi tính phí, thời lượng buổi (20261218000000_class_pricing.sql). */
  price_per_session?: number | null;
  paid_sessions?: number | null;
  minutes_per_session?: number | null;
  /** Giáo án của khoá (20261231000000_coach_plans.sql): giáo án trung tâm đã chọn / giáo án riêng của coach chính. */
  course_plan_id?: string | null;
  coach_plan_id?: string | null;
  /** Giáo án cá nhân hoá (20270102000000_class_plan_free.sql): không theo giáo án, coach chủ động nội dung. */
  plan_free?: boolean;
};

export type SessionRow = {
  id: string;
  class_id: string | null;
  lead_id: string | null;
  kind: "day" | "hoc-thu" | "bu";
  seq: number | null;
  title: string | null;
  starts_at: string;
  ends_at: string;
  venue_id: string | null;
  topic: string | null;
  plan: string | null;
  /** Buổi tặng (20261218000000_class_pricing.sql). */
  is_free?: boolean;
  status: "du-kien" | "da-day" | "huy";
  completed_at: string | null;
  /** Người dạy thực tế (dạy thay khi khác coach dạy chính của lớp). */
  teacher_id: string | null;
  assistant_id: string | null;
  /** Lý do huỷ (ví dụ mưa / sân đóng) và buổi bị thay (buổi dời) — có sau migration học bù. */
  cancel_reason?: string | null;
  replaces_session_id?: string | null;
  /** Buổi học thử: phí học thử đã thu (đồng). */
  trial_fee_paid?: number | null;
  /** Mã QR điểm danh của buổi (có sau migration 20261208). */
  checkin_code?: string | null;
};

export type StudentStatus = "dang-hoc" | "da-hoc" | "bao-luu" | "da-nghi";
/** "da-hoc" hiển thị là Đã tốt nghiệp; "bao-luu" từ migration 20261219000000_referrer.sql. */
export const STUDENT_STATUSES: { value: StudentStatus; label: string }[] = [
  { value: "dang-hoc", label: "Đang học" },
  { value: "da-hoc", label: "Đã tốt nghiệp" },
  { value: "bao-luu", label: "Bảo lưu" },
  { value: "da-nghi", label: "Đã nghỉ" },
];

export type Student = {
  id: string;
  lead_id: string | null;
  full_name: string;
  phone: string | null;
  gender: "nam" | "nu" | "khac" | null;
  birth_date: string | null;
  birth_year: number | null;
  status: StudentStatus;
  dupr_start: number | null;
  dupr_current: number | null;
  note: string | null;
  birthday_gift_year: number | null;
  created_at: string;
  /** Tài khoản NexusZone Play đã liên kết (migration 20261130000000_nexuszone_link.sql). */
  nz_user_id?: string | null;
  nz_linked_at?: string | null;
  /** DUPR mới nhất lấy từ NexusZone Play. */
  nz_dupr?: number | null;
  nz_dupr_at?: string | null;
  /** DUPR ID: điểm tự cập nhật từ file club DUPR / NexusZone (20261211000000_dupr_id.sql). */
  dupr_id?: string | null;
  /** Thời điểm của điểm DUPR đang có (file DUPR / NexusZone). */
  dupr_rated_at?: string | null;
  /** Khu vực sinh sống (20261216000000_student_level.sql). */
  area?: string | null;
  /** Người giới thiệu: thành viên đội hoặc chỉ tên (20261219000000_referrer.sql). */
  referrer_id?: string | null;
  referrer_name?: string | null;
};

export type Enrollment = {
  id: string;
  class_id: string;
  student_id: string;
  status: "dang-hoc" | "tot-nghiep" | "bao-luu" | "nghi";
  sessions_total: number | null;
  price: number | null;
  /** Học viên trả theo buổi: phí mỗi buổi (đem chia mỗi buổi thay cho giá gói ÷ số buổi). */
  price_per_session?: number | null;
  final_dupr: number | null;
  final_note: string | null;
  final_video_url: string | null;
  graduated_at: string | null;
  /** Người chốt (sale nhận 10% khi chia tiền buổi). */
  closer_id: string | null;
  created_at?: string;
  /** Trình độ coach chấm đầu / cuối khoá, thang 1.0–5.5 (20261216000000_student_level.sql). */
  level_start?: number | null;
  level_end?: number | null;
  /** Người giới thiệu nhận 2%, phần người chốt giảm 2% (20261219000000_referrer.sql). */
  referrer_id?: string | null;
  referrer_name?: string | null;
};

export type AttendanceStatus = "co-mat" | "vang" | "bao-nghi";
export type Attendance = {
  session_id: string;
  student_id: string;
  status: AttendanceStatus;
  note?: string | null;
  by_student?: boolean;
  /** Buổi học bù: đăng ký gốc được trừ buổi (null = buổi của chính lớp). */
  enrollment_id?: string | null;
  /** Học viên tự báo nghỉ sau hạn (tính như vắng). */
  late?: boolean;
  /** Học viên tự điểm danh bằng QR lúc này. */
  checked_in_at?: string | null;
};

/** Điểm danh tính vào một đăng ký: buổi của lớp gốc, hoặc buổi học bù gắn đăng ký đó. */
export function attendanceOf(
  e: { id: string; class_id: string | null; student_id: string },
  attendance: Attendance[],
  classOfSession: (sessionId: string) => string | null | undefined,
): Attendance[] {
  return attendance.filter((a) => a.student_id === e.student_id && (a.enrollment_id ? a.enrollment_id === e.id : classOfSession(a.session_id) === e.class_id));
}

export type Makeup = {
  id: string;
  enrollment_id: string;
  student_id: string;
  session_id: string;
  missed_session_id: string | null;
  note: string | null;
  created_at: string;
};

/** Kỹ năng chấm 1–5 sau buổi (chủ sản phẩm, 03/12/2026: thêm 7 kỹ năng; khoá cũ giao_bong, dink, volley, footwork giữ nguyên). */
export const SKILLS = [
  ["phat_bong", "Phát bóng"],
  ["giao_bong", "Giao bóng"],
  ["drive_fh", "Drive forehand"],
  ["drive_bh", "Drive backhand"],
  ["drop", "Drop"],
  ["volley", "Volley"],
  ["dink", "Dink"],
  ["smash", "Smash"],
  ["reset", "Reset"],
  ["speed_up", "Speed up"],
  ["footwork", "Footwork"],
] as const;
export type Scores = Partial<Record<(typeof SKILLS)[number][0], number>>;

export type Feedback = {
  session_id: string;
  student_id: string;
  scores: Scores;
  comment: string | null;
  video_url: string | null;
  homework_video_id: string | null;
  shared: boolean;
  updated_at: string;
};

export type FreeSlot = { id: string; weekday: number; start_time: string; end_time: string; venue_id: string | null; is_public: boolean; staff_user_id?: string | null };

export const FEEDBACK_CHIPS = ["Tiến bộ rõ", "Cần luyện thêm dink", "Bước chân chậm", "Giao bóng ổn định", "Giữ vợt cao hơn ở lưới"];

/**
 * Tạo lịch các buổi của một lớp cố định: chọn thứ trong tuần, giờ bắt đầu, thời lượng,
 * ngày bắt đầu và số buổi. Trả về tối đa 60 buổi.
 */
export function generateSessions(opts: { startDate: string; weekdays: number[]; time: string; minutes: number; count: number }): { starts_at: string; ends_at: string; seq: number }[] {
  const days = [...new Set(opts.weekdays)].filter((d) => d >= 1 && d <= 7);
  const count = Math.min(Math.max(opts.count, 0), 60);
  const out: { starts_at: string; ends_at: string; seq: number }[] = [];
  if (!days.length || !count) return out;
  let date = opts.startDate;
  for (let guard = 0; out.length < count && guard < 800; guard++, date = addDays(date, 1)) {
    if (!days.includes(weekdayOf(date))) continue;
    out.push({ starts_at: vnIso(date, opts.time), ends_at: vnIso(date, addMinutes(opts.time, opts.minutes)), seq: out.length + 1 });
  }
  return out;
}

/** Hai khoảng giờ có chồng nhau không. */
export function overlaps(a: { starts_at: string; ends_at: string }, b: { starts_at: string; ends_at: string }): boolean {
  return new Date(a.starts_at) < new Date(b.ends_at) && new Date(b.starts_at) < new Date(a.ends_at);
}

/** Điểm kỹ năng buổi đầu và buổi gần nhất (theo thứ tự thời gian tăng dần). */
export function skillProgress(feedbackOldestFirst: { scores: Scores }[]): { key: string; label: string; first: number; last: number }[] {
  return SKILLS.flatMap(([key, label]) => {
    const vals = feedbackOldestFirst.map((f) => f.scores?.[key]).filter((v): v is number => typeof v === "number");
    return vals.length ? [{ key, label, first: vals[0], last: vals[vals.length - 1] }] : [];
  });
}

/** Số buổi còn lại trong gói = tổng buổi − số buổi đã bị trừ (có mặt hoặc vắng không báo). */
export function sessionsLeft(total: number | null, attendance: { status: AttendanceStatus }[]): number | null {
  if (total == null) return null;
  const used = attendance.filter((a) => a.status === "co-mat" || a.status === "vang").length;
  return Math.max(total - used, 0);
}

/** Thang trình độ coach chấm đầu / cuối khoá (giống thang trình độ pickleball 1.0–5.5). */
export const LEVELS: [number, string][] = [
  [1, "1.0 · Mới làm quen"],
  [1.5, "1.5"],
  [2, "2.0 · Biết luật, đánh được"],
  [2.5, "2.5"],
  [3, "3.0 · Cơ bản vững"],
  [3.5, "3.5"],
  [4, "4.0 · Khá"],
  [4.5, "4.5"],
  [5, "5.0 · Giỏi"],
  [5.5, "5.5 · Thi đấu"],
];
/** "2.5 → 3.0" (thiếu thì "?"), không có gì thì null. */
export function levelText(start: number | null | undefined, end: number | null | undefined): string | null {
  if (start == null && end == null) return null;
  const f = (n: number | null | undefined) => (n == null ? "?" : Number(n).toFixed(1));
  return end == null ? f(start) : `${f(start)} → ${f(end)}`;
}

type Slot = Pick<SessionRow, "id" | "seq" | "starts_at" | "ends_at" | "topic" | "plan" | "is_free" | "status" | "kind">;
/**
 * Đánh số lại buổi của lớp sau khi dời một buổi (03/12/2026): thứ tự buổi theo ngày giờ, nội dung (chủ đề, giáo án)
 * và buổi tặng gắn với THỨ TỰ, không đi theo ngày — dời buổi 1 ra sau buổi 9 thì buổi đó thành buổi 9 và nhận
 * nội dung buổi 9, buổi cũ thứ 2 thành buổi 1 với nội dung buổi 1. Chỉ tính buổi lớp (kind "day") chưa huỷ.
 * Trả về các buổi cần sửa.
 */
export function renumberSessions(sessions: Slot[]): { id: string; seq: number; topic: string | null; plan: string | null; is_free: boolean }[] {
  const live = sessions.filter((s) => s.kind === "day" && s.status !== "huy");
  const byOldSeq = [...live].sort((a, b) => (a.seq ?? 1e9) - (b.seq ?? 1e9) || (a.starts_at < b.starts_at ? -1 : 1));
  const byTime = [...live].sort((a, b) => (a.starts_at < b.starts_at ? -1 : a.starts_at > b.starts_at ? 1 : (a.seq ?? 0) - (b.seq ?? 0)));
  const out: { id: string; seq: number; topic: string | null; plan: string | null; is_free: boolean }[] = [];
  byTime.forEach((s, i) => {
    const c = byOldSeq[i];
    const next = { id: s.id, seq: i + 1, topic: c.topic, plan: c.plan, is_free: Boolean(c.is_free) };
    if (s.seq !== next.seq || s.topic !== next.topic || s.plan !== next.plan || Boolean(s.is_free) !== next.is_free) out.push(next);
  });
  return out;
}

