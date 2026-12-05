"use server";

import { syncDuprFromNexusZone } from "@/lib/nexuszone-dupr";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { portalError } from "@/lib/portal";
import { revalidateZones } from "@/lib/revalidate";
import { getPortal, requireStudent } from "@/lib/student";
import { serverClient } from "@/lib/supabase/server";

type State = { ok?: boolean; message: string } | null;

/** Học viên báo nghỉ một buổi (database kiểm tra buổi của mình và hạn báo nghỉ). */
export async function reportAbsence(_p: State, f: FormData): Promise<State> {
  await requireStudent();
  const session = String(f.get("session_id") ?? "");
  const note = String(f.get("note") ?? "").trim().slice(0, 300);
  const db = await serverClient();
  const { error } = await db.rpc("report_absence", { p_session: session, p_note: note || null });
  if (error) return { message: portalError(error.message) };
  revalidatePath("/hoc-vien", "layout");
  revalidateZones();
  const c = (await getPortal()).find((x) => x.sessions.some((s) => s.id === session));
  const late = c?.sessions.find((s) => s.id === session)?.late;
  return {
    ok: true,
    message: late
      ? "Đã ghi báo muộn. Theo quy định buổi này vẫn tính như vắng; coach sẽ xem lý do của bạn."
      : "Đã báo nghỉ. Coach sẽ thấy trong danh sách buổi học.",
  };
}

export async function cancelAbsence(f: FormData) {
  await requireStudent();
  const db = await serverClient();
  const { error } = await db.rpc("cancel_absence", { p_session: String(f.get("session_id") ?? "") });
  if (error) console.error("cancel_absence", error);
  revalidatePath("/hoc-vien", "layout");
  revalidateZones();
}

/** Nhập mã liên kết NZA-XXXX-XXXX trung tâm gửi để gắn tài khoản với hồ sơ học viên. */
export async function redeemLink(_p: State, f: FormData): Promise<State> {
  const me = await requireStudent();
  if (!me.nzUserId) return { message: portalError("not_linked") };
  const code = String(f.get("code") ?? "").trim().toUpperCase();
  if (!/^(NZA)?[0-9A-F]{8}$/.test(code.replace(/[^0-9A-Z]/g, ""))) return { message: "Mã có dạng NZA-XXXX-XXXX." };
  const db = await serverClient();
  const { error } = await db.rpc("redeem_my_link", { p_code: code });
  if (error) return { message: portalError(error.message) };
  await syncDuprFromNexusZone(); // DUPR ID + điểm trong hồ sơ NexusZone về hồ sơ vừa gắn
  revalidatePath("/hoc-vien", "layout");
  redirect("/hoc-vien?da-gan=1");
}

export async function studentSignOut() {
  const db = await serverClient();
  await db.auth.signOut();
  redirect("/");
}

/** Học viên tự điểm danh có mặt bằng mã QR của buổi. */
export async function studentCheckin(_p: State, f: FormData): Promise<State> {
  await requireStudent();
  const db = await serverClient();
  const { data, error } = await db.rpc("student_checkin", { p_session: String(f.get("session_id") ?? ""), p_code: String(f.get("code") ?? "") });
  if (error) {
    const m = error.message;
    if (m.includes("bad_code")) return { message: "Mã QR không đúng hoặc đã được đổi. Bạn quét lại mã coach đang mở nhé." };
    if (m.includes("not_open")) return { message: "Chỉ điểm danh được từ 30 phút trước giờ học tới 30 phút sau khi kết thúc." };
    if (m.includes("session_not_found")) return { message: "Buổi này không có trong lịch học của bạn." };
    return { message: portalError(m) };
  }
  revalidatePath("/hoc-vien", "layout");
  revalidateZones();
  return { ok: true, message: data === "already" ? "Bạn đã được điểm danh có mặt buổi này rồi." : "Đã điểm danh có mặt. Chúc buổi học vui!" };
}

// ------------------------------------------------------------------ tin nhắn, đặt lịch (20261212000000_portal_chat.sql)
const chatError = (m: string) =>
  m.includes("not_student")
    ? "Tài khoản chưa gắn hồ sơ học viên của trung tâm."
    : m.includes("rate_limited")
      ? "Bạn gửi hơi nhanh, đợi một chút rồi gửi lại nhé."
      : m.includes("phone_required")
        ? "Bạn điền số điện thoại (10 số) để trung tâm gọi xác nhận nhé."
        : m.includes("slot_not_found") || m.includes("class_not_found") || m.includes("time_not_free")
          ? "Giờ / lớp này không còn trống nữa, bạn chọn cái khác nhé."
          : m.includes("bad_time")
            ? "Giờ đặt chưa hợp lệ, bạn chọn lại nhé."
            : m.includes("empty_message")
              ? "Bạn chưa nhập nội dung."
              : "Chưa gửi được, bạn thử lại sau nhé.";

/** Mở cuộc trò chuyện với một coach (staff trống = trung tâm) rồi sang trang Tin nhắn. */
export async function startChat(f: FormData) {
  await requireStudent();
  const db = await serverClient();
  const staff = String(f.get("staff") ?? "") || null;
  const { data, error } = await db.rpc("start_thread", { p_coach: String(f.get("coach_id") ?? ""), p_staff: staff });
  if (error) {
    console.error("start_thread", error.message);
    redirect("/hoc-vien/tin-nhan?loi=1");
  }
  redirect(`/hoc-vien/tin-nhan?t=${data}`);
}

/** Gửi tin nhắn trong một cuộc trò chuyện. */
export async function sendChat(_p: State, f: FormData): Promise<State> {
  await requireStudent();
  const db = await serverClient();
  const { error } = await db.rpc("send_message", { p_thread: String(f.get("thread") ?? ""), p_body: String(f.get("body") ?? "") });
  if (error) return { message: chatError(error.message) };
  revalidatePath("/hoc-vien", "layout");
  return { ok: true, message: "" };
}

/** Gửi yêu cầu đặt lịch: thành nhu cầu ở Tuyển sinh + tin nhắn cho coach; sale gọi xác nhận. */
export async function bookLesson(_p: State, f: FormData): Promise<State> {
  await requireStudent();
  const db = await serverClient();
  const s = (k: string) => String(f.get(k) ?? "").trim() || null;
  const classId = s("class_id");
  const start = Date.parse(s("start") ?? "");
  const minutes = Number(s("minutes") ?? 60);
  if (!classId && (Number.isNaN(start) || ![60, 90, 120].includes(minutes))) return { message: chatError("bad_time") };
  const { error } = classId
    ? await db.rpc("request_booking", {
        p_coach: s("coach_id"),
        p_staff: s("staff"),
        p_slot: null,
        p_class: classId,
        p_date: s("date"),
        p_note: s("note"),
        p_phone: s("phone"),
      })
    : await db.rpc("request_booking_at", {
        p_coach: s("coach_id"),
        p_staff: s("staff"),
        p_start: new Date(start).toISOString(),
        p_end: new Date(start + minutes * 60_000).toISOString(),
        p_note: s("note"),
        p_phone: s("phone"),
      });
  if (error) return { message: chatError(error.message) };
  revalidatePath("/hoc-vien", "layout");
  return { ok: true, message: "Đã gửi yêu cầu đặt lịch. Trung tâm sẽ gọi xác nhận và xếp lịch cho bạn; bạn theo dõi ở Tin nhắn." };
}

/** Bật / tắt email nhắc lịch học ngày mai. */
export async function setReminder(_p: State, f: FormData): Promise<State> {
  await requireStudent();
  const db = await serverClient();
  const on = f.get("on") === "1";
  const { error } = await db.rpc("set_my_reminder", { p_coach: String(f.get("coach_id") ?? ""), p_on: on });
  if (error) return { message: chatError(error.message) };
  revalidatePath("/hoc-vien", "layout");
  return { ok: true, message: on ? "Đã bật email nhắc lịch." : "Đã tắt email nhắc lịch." };
}

/** Gửi câu hỏi từ trang Trợ giúp: thành tin nhắn cho trung tâm. */
export async function askCenter(_p: State, f: FormData): Promise<State> {
  await requireStudent();
  const db = await serverClient();
  const topic = String(f.get("topic") ?? "").trim();
  const body = String(f.get("body") ?? "").trim();
  if (!body) return { message: "Bạn chưa nhập nội dung." };
  const { data: thread, error } = await db.rpc("start_thread", { p_coach: String(f.get("coach_id") ?? ""), p_staff: null });
  if (error) return { message: chatError(error.message) };
  const { error: e2 } = await db.rpc("send_message", { p_thread: thread, p_body: topic ? `[${topic}] ${body}` : body });
  if (e2) return { message: chatError(e2.message) };
  revalidatePath("/hoc-vien", "layout");
  return { ok: true, message: "Đã gửi. Trung tâm sẽ trả lời ở mục Tin nhắn." };
}

/** Học viên chấm 1–5 sao cho buổi đã học (có mặt); chấm lại thì ghi đè. */
export async function rateSession(f: FormData) {
  await requireStudent();
  const db = await serverClient();
  const { error } = await db.rpc("rate_session", { p_session: String(f.get("session_id") ?? ""), p_stars: Number(f.get("stars")), p_comment: null });
  if (error) console.error("rate_session", error.message);
  revalidatePath("/hoc-vien", "layout");
}

/** Học viên đánh giá một khoá / gói đã học: sân, coach, khoá học (1–5 sao) + nhận xét + góp ý (migration 20261224000000). */
export async function submitReview(_p: State, f: FormData): Promise<State> {
  await requireStudent();
  const star = (k: string) => {
    const n = Number(f.get(k));
    return n >= 1 && n <= 5 ? Math.round(n) : null;
  };
  const text = (k: string) => String(f.get(k) ?? "").trim().slice(0, 1000) || null;
  const db = await serverClient();
  const { error } = await db.rpc("submit_student_review", {
    p_enrollment: String(f.get("enrollment_id") ?? ""),
    p_venue: star("venue_stars"),
    p_coach: star("coach_stars"),
    p_course: star("course_stars"),
    p_comment: text("comment"),
    p_feedback: text("feedback"),
  });
  if (error) {
    if (error.message.includes("empty_review")) return { message: "Bạn chấm sao hoặc viết vài dòng nhé." };
    if (error.message.includes("not_attended")) return { message: "Bạn học ít nhất một buổi rồi mới đánh giá được." };
    if (error.message.includes("submit_student_review")) return { message: "Trung tâm chưa mở tính năng đánh giá. Bạn thử lại sau nhé." };
    return { message: portalError(error.message) };
  }
  revalidatePath("/hoc-vien", "layout");
  revalidateZones();
  return { ok: true, message: "Cảm ơn bạn! Trung tâm đã nhận đánh giá." };
}

/** "Dấu" hộp thư của học viên (mốc tin cuối + chưa đọc) — trang Tin nhắn hỏi 3 giây/lần để hiện tin mới ngay. */
export async function studentPulse(): Promise<string> {
  const db = await serverClient();
  const { data, error } = await db.rpc("my_threads");
  if (error) return "";
  return ((data ?? []) as { id: string; last_at: string; unread: number }[]).map((t) => `${t.id}:${t.last_at}:${t.unread}`).join("|");
}
