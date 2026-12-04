"use server";

import { can, requirePerm } from "@/lib/auth";
import { toMin } from "@/lib/coach-hours";
import { revalidateZones } from "@/lib/revalidate";
import { serverClient } from "@/lib/supabase/server";
import { isDate, isTime } from "@/lib/time";

// Khung giờ dạy + khoá lịch của coach (20270103000000_coach_hours.sql). Coach sửa của mình; Quản lý đào tạo sửa được của mọi coach.
type FormState = { ok?: boolean; message: string } | null;

const str = (f: FormData, k: string, max = 120) => String(f.get(k) ?? "").trim().slice(0, max);
const MISSING = "Database chưa có khung giờ dạy — cần chạy migration 20270103000000_coach_hours.sql.";

async function ctx(f: FormData) {
  const session = await requirePerm("lich-cua-toi");
  const target = str(f, "user_id") || session.userId;
  if (target !== session.userId && !can(session, "lich-trung-tam")) throw new Error("Bạn chỉ sửa được khung giờ của mình.");
  return { session, target, coachId: session.coach.id, db: await serverClient() };
}
const fail = (where: string, error: { code?: string; message?: string }): FormState => {
  console.error(where, error);
  return { message: error.code === "42P01" || /coach_(hours|blocks)/.test(error.message ?? "") ? MISSING : "Chưa lưu được, thử lại sau." };
};

export async function addCoachHours(_p: FormState, f: FormData): Promise<FormState> {
  const { target, coachId, db } = await ctx(f);
  const days = [...new Set(f.getAll("weekday").map(Number))].filter((d) => d >= 1 && d <= 7);
  const start = str(f, "start_time");
  const end = str(f, "end_time");
  if (!days.length) return { message: "Chọn ít nhất một thứ trong tuần." };
  if (!isTime(start) || !isTime(end) || toMin(end) <= toMin(start)) return { message: "Giờ kết thúc phải sau giờ bắt đầu." };
  const { error } = await db.from("coach_hours").insert(days.map((weekday) => ({ coach_id: coachId, user_id: target, weekday, start_time: start, end_time: end })));
  if (error) return fail("addCoachHours", error);
  revalidateZones();
  return { ok: true, message: `Đã thêm khung giờ cho ${days.length} ngày trong tuần` };
}

export async function deleteCoachHour(f: FormData) {
  const { coachId, db } = await ctx(f);
  const { error } = await db.from("coach_hours").delete().eq("id", str(f, "id")).eq("coach_id", coachId);
  if (error) throw error;
  revalidateZones();
}

export async function addCoachBlock(_p: FormState, f: FormData): Promise<FormState> {
  const { target, coachId, db } = await ctx(f);
  const day = str(f, "day");
  const whole = f.get("whole") === "on";
  const start = str(f, "start_time");
  const end = str(f, "end_time");
  if (!isDate(day)) return { message: "Chọn ngày khoá lịch." };
  if (!whole && (!isTime(start) || !isTime(end) || toMin(end) <= toMin(start))) return { message: "Chọn khoảng giờ (giờ kết thúc sau giờ bắt đầu) hoặc tick Cả ngày." };
  const { error } = await db.from("coach_blocks").insert({
    coach_id: coachId,
    user_id: target,
    day,
    start_time: whole ? null : start,
    end_time: whole ? null : end,
    note: str(f, "note") || null,
  });
  if (error) return fail("addCoachBlock", error);
  revalidateZones();
  return { ok: true, message: "Đã khoá lịch" };
}

export async function deleteCoachBlock(f: FormData) {
  const { coachId, db } = await ctx(f);
  const { error } = await db.from("coach_blocks").delete().eq("id", str(f, "id")).eq("coach_id", coachId);
  if (error) throw error;
  revalidateZones();
}
