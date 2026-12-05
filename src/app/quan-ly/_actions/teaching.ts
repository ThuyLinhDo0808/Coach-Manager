"use server";

import { canOpen } from "@/lib/access";
import { revalidatePath } from "next/cache";
import { revalidateZones } from "@/lib/revalidate";
import { redirect } from "next/navigation";
import { can, requirePerm, requireSession } from "@/lib/auth";
import { zoneBase } from "@/lib/zone";
import type { Perm } from "@/lib/permissions";
import { normalizePhone } from "@/lib/format";
import { cleanDuprId } from "@/lib/dupr";
import { syncDuprFromNexusZone } from "@/lib/nexuszone-dupr";
import { tuition } from "@/lib/teach-price";
import { pickPlan } from "@/lib/course-plans";
import { parsePlanChoice } from "@/lib/coach-plans";
import { serverClient } from "@/lib/supabase/server";
import { classCode, FORMATS, generateSessions, overlaps, PROGRAMS, renumberSessions, SKILLS, type AttendanceStatus, type SessionRow } from "@/lib/teaching";
import { addDays, addMinutes, dmy, isDate, isTime, vnDate, vnIso, vnTime } from "@/lib/time";

const addDaysIso = (d: string) => addDays(d, 1);

export type FormState = { ok?: boolean; message: string } | null;

const str = (f: FormData, k: string, max = 300) => String(f.get(k) ?? "").trim().slice(0, max);
const opt = (f: FormData, k: string, max = 300) => str(f, k, max) || null;
const int = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").replace(/[^\d]/g, "");
  return v ? Number(v) : null;
};
const dec = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").replace(",", ".").trim();
  return /^\d(\.\d{1,2})?$/.test(v) ? Number(v) : null;
};

async function ctx(...perms: Perm[]) {
  const session = perms.length ? await requirePerm(...perms) : await requireSession();
  return { session, coachId: session.coach.id, db: await serverClient() };
}
const refresh = () => {
  revalidateZones();
};

/** Địa chỉ quay về sau khi lưu (popup ở trang khoá học): chỉ nhận đường dẫn trong web. */
const backTo = (f: FormData) => {
  const b = str(f, "back", 300);
  return b.startsWith("/") && !b.startsWith("//") ? b : null;
};

// ---------------------------------------------------------------- lớp
export async function createClass(_p: FormState, f: FormData): Promise<FormState> {
  const { session: me, coachId, db } = await ctx("lop-sua");
  // Mã lớp tự ghép từ Khoá học + Hình thức + số thứ tự (Cơ bản_1:1_K01); không có thì lấy ô tên lớp (cách cũ).
  const program = str(f, "program", 60);
  const format = str(f, "format");
  const codeNo = int(f, "code_no");
  const coded = (PROGRAMS as readonly string[]).includes(program) && FORMATS.some((x) => x.value === format) && codeNo != null && codeNo >= 1 && codeNo <= 999;
  const title = coded ? classCode(program, format, codeNo) : str(f, "title", 120);
  if (title.length < 2) return { message: "Chọn khoá học, hình thức học và số thứ tự để tạo mã lớp." };
  const kind = str(f, "kind");

  // Các buổi: danh sách cụ thể (ngày + giờ từng buổi, chọn trên lịch; "free" = buổi tặng) — hoặc cách cũ: thứ + giờ + số buổi.
  let planned: { starts_at: string; ends_at: string; seq: number; is_free?: boolean }[] = [];
  const raw = str(f, "sessions_json", 20000);
  const priced = f.has("price_per_session");
  if (raw) {
    let list: { date?: string; start?: string; end?: string; free?: boolean }[] = [];
    try {
      list = JSON.parse(raw);
    } catch {
      return { message: "Danh sách buổi học chưa đúng, bạn thử lại nhé." };
    }
    const ok = list.filter((x) => isDate(x.date) && isTime(x.start) && isTime(x.end)).slice(0, 120);
    if (ok.length !== list.length) return { message: "Mỗi buổi cần đủ ngày, giờ bắt đầu và giờ kết thúc." };
    if (ok.some((x) => x.end! <= x.start!)) return { message: "Giờ kết thúc phải sau giờ bắt đầu." };
    planned = ok
      .map((x) => ({ starts_at: vnIso(x.date!, x.start!), ends_at: vnIso(x.date!, x.end!), is_free: x.free === true }))
      .sort((a, b) => (a.starts_at < b.starts_at ? -1 : 1))
      .map((x, i) => ({ ...x, seq: i + 1 }));
  } else {
    const startDate = str(f, "start_date");
    const time = str(f, "time");
    const count = int(f, "count") ?? 0;
    const weekdays = f.getAll("weekdays").map(Number);
    if (count > 0 && weekdays.length > 0) {
      if (!isDate(startDate) || !isTime(time)) return { message: "Chọn ngày bắt đầu và giờ học để tạo lịch." };
      planned = generateSessions({ startDate, weekdays, time, minutes: int(f, "minutes") ?? 90, count });
    }
  }

  // Lớp tạo sau khi đã chốt với học viên: phải đủ thông tin mới tạo (form Tạo khoá học mới).
  let pricing: Record<string, unknown> = {};
  if (priced) {
    const perSession = int(f, "price_per_session") ?? 0;
    const paid = int(f, "paid_sessions") ?? 0;
    const free = int(f, "free_sessions") ?? 0;
    const pct = Number(str(f, "discount_pct").replace(",", ".")) || 0;
    const minutes = int(f, "minutes");
    const missing: string[] = [];
    if (!coded) missing.push("khoá học, hình thức học");
    if (!opt(f, "venue_id")) missing.push("sân");
    if (!opt(f, "main_coach_id")) missing.push("coach dạy chính");
    if (!(perSession > 0)) missing.push("học phí / buổi");
    if (!(paid >= 1 && paid <= 200)) missing.push("số buổi");
    if (!(minutes != null && minutes >= 15 && minutes <= 600)) missing.push("thời lượng");
    if (pct < 0 || pct > 100 || free < 0 || free > 50) missing.push("ưu đãi");
    if (planned.length !== paid + free) missing.push(`lịch đủ ${paid + free} buổi`);
    if (missing.length) return { message: `Chưa đủ thông tin để tạo lớp: ${missing.join(", ")}.` };
    // Buổi tặng là các buổi cuối.
    planned = planned.map((x, i) => ({ ...x, is_free: i >= paid }));
    const fee = tuition(perSession, paid, pct > 0 ? { kind: "pct", pct } : free > 0 ? { kind: "free", sessions: free } : { kind: "none" });
    const includeCourt = f.get("include_court") === "on";
    pricing = {
      price: fee.total,
      price_per_session: perSession,
      minutes_per_session: minutes,
      paid_sessions: paid,
      discount_pct: pct,
      free_sessions: free,
      include_court: includeCourt,
      court_fee: includeCourt ? int(f, "court_fee") : null,
      ...(() => {
        let svc: string[] = [];
        try {
          svc = (JSON.parse(str(f, "services", 200) || "[]") as unknown[]).filter((x): x is string => typeof x === "string" && ["ball", "picker", "assistant"].includes(x));
        } catch {
          svc = [];
        }
        return svc.length ? { services: svc, service_fee: int(f, "service_fee") } : {};
      })(),
      center_pays_court: includeCourt,
      is_recruiting: false,
    };
  }

  // Khoá học trùng tên một mẫu khoá thì gắn mẫu đó (giáo án, trang công khai).
  let courseId = opt(f, "course_id");
  if (!courseId && program) {
    const { data: courses } = await db.from("courses").select("id, title").eq("coach_id", coachId);
    courseId = ((courses ?? []) as { id: string; title: string }[]).find((c) => c.title.trim().toLowerCase() === program.toLowerCase())?.id ?? null;
  }
  const fmt = FORMATS.find((x) => x.value === format);
  const { data: cls, error } = await db
    .from("classes")
    .insert({
      coach_id: coachId,
      title,
      kind: ["lop", "kem-1-1", "buoi-le"].includes(kind) ? kind : "lop",
      course_id: courseId,
      venue_id: opt(f, "venue_id"),
      schedule_text: opt(f, "schedule_text", 120),
      start_date: planned[0] ? planned[0].starts_at.slice(0, 10) : null,
      max_students: int(f, "max_students") ?? fmt?.max ?? null,
      price: int(f, "price"),
      is_recruiting: f.get("is_recruiting") === "on",
      main_coach_id: opt(f, "main_coach_id"),
      assistant_id: opt(f, "assistant_id"),
      center_pays_court: f.get("center_pays_court") === "on",
      ...(coded ? { program, format, code_no: codeNo } : {}),
      ...pricing,
    })
    .select("id")
    .single();
  if (error) {
    console.error("createClass", error);
    if (/price_per_session|paid_sessions|free_sessions|include_court|is_free/.test(error.message ?? ""))
      return { message: "Database chưa có cột học phí của lớp — cần chạy migration 20261218000000_class_pricing.sql." };
    if (/services|service_fee/.test(error.message ?? "")) return { message: "Cần chạy migration 20261221000000_training_costs.sql trên database." };
    return { message: "Chưa tạo được lớp, bạn thử lại nhé." };
  }

  // Giáo án của khoá (04/12/2026): Quản lý đào tạo chọn theo yêu cầu học viên — giáo án trung tâm (tự chọn hoặc một phiên bản)
  // hoặc giáo án riêng của coach dạy chính. Nội dung từng buổi chép vào buổi học.
  const choice = parsePlanChoice(str(f, "plan", 80)) ?? { course: null, coach: null };
  let picked: { course: string | null; coach: string | null } = { course: null, coach: null };
  // Giáo án cá nhân hoá: buổi chỉ có ngày giờ, không chép nội dung.
  const free = Boolean(choice.free);
  if (planned.length) {
    let curriculum: { title: string; content: string }[] = [];
    if (choice.coach && !free) {
      // Chỉ giáo án riêng của coach dạy chính khoá này.
      const { data: own } = await db.from("coach_plans").select("id, lessons").eq("id", choice.coach).eq("owner_id", opt(f, "main_coach_id") ?? "").maybeSingle();
      if (own) {
        curriculum = (own.lessons as typeof curriculum) ?? [];
        picked = { course: null, coach: own.id as string };
      }
    }
    if (!picked.coach && courseId && !free) {
      // Giáo án đúng số buổi + thời lượng của lớp (Đào tạo › Giáo án); chưa có thì giáo án mặc định của khoá.
      const { data: plans } = await db.from("course_plans").select("id, sessions, minutes, audience, lessons").eq("course_id", courseId);
      const list = (plans ?? []) as { id: string; sessions: number; minutes: number; audience: string; lessons: typeof curriculum }[];
      const plan = list.find((p) => p.id === choice.course) ?? pickPlan(list, planned.length, int(f, "minutes") ?? 120);
      if (plan) {
        curriculum = plan.lessons ?? [];
        picked = { course: choice.course && plan.id === choice.course ? plan.id : null, coach: null };
      } else {
        const { data: course } = await db.from("courses").select("curriculum").eq("id", courseId).maybeSingle();
        curriculum = (course?.curriculum as typeof curriculum) ?? [];
      }
    }
    // Mọi dòng phải cùng các cột: gửi is_free cho cả buổi thường (false) — thiếu cột ở vài dòng thì PostgREST điền null
    // và cả lô bị từ chối (is_free not null), lớp có ưu đãi tặng buổi bị tạo ra mà không có buổi nào.
    const anyFree = planned.some((x) => x.is_free);
    const rows = planned.map(({ is_free, ...s }, i) => ({
      ...s,
      ...(anyFree ? { is_free: Boolean(is_free) } : {}),
      coach_id: coachId,
      class_id: cls.id,
      venue_id: opt(f, "venue_id"),
      topic: curriculum[i]?.content ?? null,
    }));
    const { error: e2 } = await db.from("class_sessions").insert(rows);
    if (e2) {
      // Không để lại lớp rỗng: xoá lớp vừa tạo và báo lỗi để tạo lại.
      console.error("createClass sessions", e2);
      await db.from("classes").delete().eq("id", cls.id).eq("coach_id", coachId);
      return { message: /is_free/.test(e2.message ?? "") ? "Database chưa có cột buổi tặng — cần chạy migration 20261218000000_class_pricing.sql." : "Chưa tạo được các buổi học, lớp chưa được tạo — bạn thử lại nhé." };
    }
  }
  // Ghi giáo án đã chọn vào khoá (database kiểm giáo án riêng thuộc coach dạy chính). Chưa chạy migration thì bỏ qua.
  if (picked.course || picked.coach || free) {
    const { error: e3 } = await db
      .from("classes")
      .update(free ? { plan_free: true } : { course_plan_id: picked.course, coach_plan_id: picked.coach })
      .eq("id", cls.id)
      .eq("coach_id", coachId);
    if (e3) console.error("createClass plan", e3);
  }
  // Học viên của khoá (chọn ngay trong form): học viên có sẵn ghi danh luôn, học viên mới tạo hồ sơ rồi ghi danh.
  const failed = await enrollFromForm(db, coachId, cls.id, str(f, "students_json", 20000), me.userId);
  refresh();
  redirect(`${await zoneBase()}/khoa-hoc/${cls.id}${failed.length ? `?loi=${encodeURIComponent(`Chưa thêm được: ${failed.join(", ")} — thêm lại ở mục Học viên.`)}` : ""}`);
}

/** Ghi danh danh sách học viên gửi từ form Tạo khoá học; trả về tên những người chưa thêm được. */
async function enrollFromForm(db: Db, coachId: string, classId: string, raw: string, meId: string): Promise<string[]> {
  if (!raw) return [];
  let list: { id?: unknown; name?: unknown; phone?: unknown; gender?: unknown; closer?: unknown }[] = [];
  try {
    const v = JSON.parse(raw);
    list = Array.isArray(v) ? v.slice(0, 20) : [];
  } catch {
    return [];
  }
  const failed: string[] = [];
  for (const x of list) {
    const name = typeof x.name === "string" ? x.name.trim().slice(0, 80) : "";
    const closer = typeof x.closer === "string" ? x.closer : "";
    try {
      let studentId = typeof x.id === "string" ? x.id : "";
      if (!studentId) {
        if (name.length < 2) continue;
        const phone = typeof x.phone === "string" && x.phone ? normalizePhone(x.phone) : null;
        const gender = typeof x.gender === "string" && ["nam", "nu", "khac"].includes(x.gender) ? x.gender : null;
        const { data, error } = await db.from("students").insert({ coach_id: coachId, full_name: name, phone, gender }).select("id").single();
        if (error) throw error;
        studentId = data.id;
      }
      await enrollInternal(db, coachId, classId, studentId, closer || meId);
    } catch (e) {
      console.error("enrollFromForm", e);
      failed.push(name || "1 học viên");
    }
  }
  return failed;
}

/**
 * Xoá khoá học (lớp) tạo nhầm (03/12/2026). Chỉ xoá khi chưa phát sinh gì: chưa buổi nào đã dạy, chưa điểm danh,
 * chưa có thu chi / chi trả trợ giảng gắn lớp. Đã phát sinh thì đổi trạng thái "Đã huỷ" để giữ số liệu tiền.
 * Xoá lớp kéo theo các buổi, đăng ký vào lớp (database tự xoá theo).
 */
export async function deleteClass(f: FormData) {
  const { coachId, db } = await ctx("lop-sua");
  const id = str(f, "id");
  const base = await zoneBase();
  const { data: sessions } = await db.from("class_sessions").select("id, status").eq("coach_id", coachId).eq("class_id", id);
  const ids = (sessions ?? []).map((s: { id: string }) => s.id);
  const taught = (sessions ?? []).some((s: { status: string }) => s.status === "da-day");
  const [att, ledger, paid] = await Promise.all([
    ids.length ? db.from("attendance").select("session_id", { count: "exact", head: true }).eq("coach_id", coachId).in("session_id", ids) : Promise.resolve({ count: 0 }),
    db.from("ledger").select("id", { count: "exact", head: true }).eq("coach_id", coachId).eq("class_id", id),
    db.from("assistant_payments").select("id", { count: "exact", head: true }).eq("coach_id", coachId).eq("class_id", id),
  ]);
  if (taught || (att.count ?? 0) > 0 || (ledger.count ?? 0) > 0 || (paid.count ?? 0) > 0) redirect(`${base}/khoa-hoc/${id}?loi=xoa`);
  const { error } = await db.from("classes").delete().eq("id", id).eq("coach_id", coachId);
  if (error) throw error;
  refresh();
  redirect(`${base}/khoa-hoc`);
}

/**
 * Huỷ cả khoá (03/12/2026): khoá đã dạy / điểm danh nên không xoá được. Các buổi chưa diễn ra chuyển "huỷ",
 * học viên đang học / bảo lưu chuyển "đã nghỉ" (gói không còn hiện ở khu học viên), khoá thôi tuyển sinh.
 * Buổi đã dạy, điểm danh, thu chi giữ nguyên. Mở lại khoá chỉ đổi trạng thái khoá.
 */
export async function cancelClass(f: FormData) {
  const { coachId, db } = await ctx("lop-sua");
  const id = str(f, "id");
  if (str(f, "mode") === "mo-lai") {
    const { error } = await db.from("classes").update({ status: "dang-dien-ra" }).eq("id", id).eq("coach_id", coachId);
    if (error) throw error;
  } else {
    const now = new Date().toISOString();
    const { error } = await db.from("classes").update({ status: "huy", is_recruiting: false }).eq("id", id).eq("coach_id", coachId);
    if (error) throw error;
    const { error: e1 } = await db.from("class_sessions").update({ status: "huy" }).eq("coach_id", coachId).eq("class_id", id).eq("status", "du-kien").gt("starts_at", now);
    if (e1) throw e1;
    const { error: e2 } = await db.from("enrollments").update({ status: "nghi" }).eq("coach_id", coachId).eq("class_id", id).in("status", ["dang-hoc", "bao-luu"]);
    if (e2) throw e2;
  }
  refresh();
  const back = backTo(f);
  if (back) redirect(back);
}

export async function updateClass(f: FormData) {
  const { coachId, db } = await ctx("lop-sua");
  const id = str(f, "id");
  const patch: Record<string, unknown> = {};
  if (f.has("title")) patch.title = str(f, "title", 120);
  if (f.has("status")) patch.status = str(f, "status");
  if (f.has("venue_id")) patch.venue_id = opt(f, "venue_id");
  if (f.has("schedule_text")) patch.schedule_text = opt(f, "schedule_text", 120);
  if (f.has("max_students")) patch.max_students = int(f, "max_students");
  if (f.has("price")) patch.price = int(f, "price");
  if (f.has("recruiting_flag")) patch.is_recruiting = f.get("is_recruiting") === "on";
  if (f.has("court_flag")) patch.center_pays_court = f.get("center_pays_court") === "on";
  if (f.has("main_coach_id")) patch.main_coach_id = opt(f, "main_coach_id");
  if (f.has("assistant_id")) patch.assistant_id = opt(f, "assistant_id");
  const { data: before } = await db.from("classes").select("main_coach_id, assistant_id").eq("id", id).eq("coach_id", coachId).maybeSingle();
  const { error } = await db.from("classes").update(patch).eq("id", id).eq("coach_id", coachId);
  if (error) throw error;
  // Đổi coach dạy chính / trợ giảng: áp cho các buổi chưa diễn ra đang theo người cũ (buổi dạy thay giữ nguyên).
  const now = new Date().toISOString();
  for (const [col, key] of [["teacher_id", "main_coach_id"], ["assistant_id", "assistant_id"]] as const) {
    if (!(key in patch) || !before || before[key] === patch[key]) continue;
    let q = db.from("class_sessions").update({ [col]: patch[key] }).eq("class_id", id).eq("status", "du-kien").gt("starts_at", now);
    q = before[key] ? q.eq(col, before[key]) : q.is(col, null);
    const { error: e2 } = await q;
    if (e2) throw e2;
  }
  // Giáo án của khoá (Quản lý đào tạo chọn): đổi thì nội dung các buổi chưa dạy đổi theo, buổi đã dạy giữ nguyên.
  const planPick = str(f, "plan", 80);
  const choice = f.has("plan") && planPick !== str(f, "plan_was", 80) ? parsePlanChoice(planPick) : null;
  if (choice) {
    const { error: e3 } = await db.rpc(
      "set_class_plan",
      choice.free ? { p_class: id, p_course_plan: null, p_coach_plan: null, p_free: true } : { p_class: id, p_course_plan: choice.course, p_coach_plan: choice.coach },
    );
    if (e3)
      throw new Error(
        /coach_plan_owner/.test(e3.message ?? "")
          ? "Giáo án riêng chỉ chọn được cho khoá mà coach đó dạy chính."
          : choice.free && /set_class_plan|function/.test(e3.message ?? "")
            ? "Cần chạy migration 20270102000000_class_plan_free.sql trên Supabase để dùng Giáo án cá nhân hoá."
            : e3.message,
      );
  }
  refresh();
  const back = backTo(f);
  if (back) redirect(back);
}

export async function addSession(_p: FormState, f: FormData): Promise<FormState> {
  const { session: me, coachId, db } = await ctx("lop-sua", "tuyen-sinh");
  const classId = opt(f, "class_id");
  // Buổi của lớp: người sửa lớp. Buổi học thử (không có lớp): người làm tuyển sinh.
  if (classId ? !can(me, "lop-sua") : !can(me, "tuyen-sinh")) return { message: "Bạn không có quyền thêm buổi này." };
  const date = str(f, "date");
  const time = str(f, "time");
  const minutes = int(f, "minutes") ?? 90;
  if (!isDate(date) || !isTime(time)) return { message: "Chọn ngày và giờ của buổi." };
  const leadId = opt(f, "lead_id");
  let seq: number | null = null;
  if (classId) {
    const { count } = await db.from("class_sessions").select("id", { count: "exact", head: true }).eq("class_id", classId).neq("status", "huy");
    seq = (count ?? 0) + 1;
  }
  const { error } = await db
    .from("class_sessions")
    .insert({
      coach_id: coachId,
      class_id: classId,
      lead_id: leadId,
      kind: classId ? "day" : "hoc-thu",
      seq,
      title: opt(f, "title", 120),
      starts_at: vnIso(date, time),
      ends_at: vnIso(date, addMinutes(time, minutes)),
      venue_id: opt(f, "venue_id"),
      topic: opt(f, "topic", 200),
      ...(opt(f, "teacher_id") ? { teacher_id: opt(f, "teacher_id") } : {}),
    });
  if (error) {
    console.error("addSession", error);
    return { message: "Chưa tạo được buổi, bạn thử lại nhé." };
  }
  if (classId) await renumberClass(db, coachId, classId);
  if (leadId) {
    await db.from("leads").update({ status: "hen-hoc-thu", contacted_at: new Date().toISOString() }).eq("id", leadId).eq("coach_id", coachId).in("status", ["moi", "da-lien-he"]);
    await db.from("lead_notes").insert({
      coach_id: coachId, lead_id: leadId, author_id: me.userId, kind: "hen",
      body: `Hẹn học thử ${time} ngày ${date.split("-").reverse().join("/")}`,
    });
  }
  refresh();
  if (leadId) redirect(`${await zoneBase()}/nhu-cau?id=${leadId}#chi-tiet`);
  return { ok: true, message: "Đã thêm buổi" };
}

export async function updateSession(f: FormData) {
  const { session: me, coachId, db } = await ctx("diem-danh", "lich-trung-tam", "phan-cong");
  const id = str(f, "id");
  const patch: Record<string, unknown> = {};
  const date = str(f, "date");
  const time = str(f, "time");
  // Dời buổi, đổi sân: chỉ người quản lý lịch. Đổi người dạy / trợ giảng (dạy thay): người phân công.
  // Coach / trợ giảng chỉ hoàn tất buổi và ghi nội dung (database cũng chặn: guard_session_update).
  const reschedule = f.has("venue_id") || (isDate(date) && isTime(time));
  if (reschedule && !can(me, "lich-trung-tam")) throw new Error("Bạn không có quyền dời buổi học.");
  if ((f.has("teacher_id") || f.has("assistant_id")) && !can(me, "phan-cong")) throw new Error("Bạn không có quyền phân công người dạy.");
  if (f.has("topic")) patch.topic = opt(f, "topic", 200);
  if (f.has("plan")) patch.plan = opt(f, "plan", 2000);
  if (f.has("venue_id")) patch.venue_id = opt(f, "venue_id");
  if (f.has("teacher_id")) patch.teacher_id = opt(f, "teacher_id");
  if (f.has("assistant_id")) patch.assistant_id = opt(f, "assistant_id");
  const { data: cur } = await db.from("class_sessions").select("id, class_id, kind, seq, starts_at, ends_at, teacher_id, status").eq("id", id).eq("coach_id", coachId).maybeSingle();
  const row = cur as Pick<SessionRow, "id" | "class_id" | "kind" | "seq" | "starts_at" | "ends_at" | "teacher_id" | "status"> | null;
  const base = await zoneBase();
  const fail = (msg: string): never => {
    if (row?.class_id) redirect(`${base}/khoa-hoc/${row.class_id}?sua=${id}&loi=${encodeURIComponent(msg)}`);
    throw new Error(msg);
  };
  let moved = false;
  if (isDate(date) && isTime(time)) {
    const minutes = int(f, "minutes") ?? 90;
    patch.starts_at = vnIso(date, time);
    patch.ends_at = vnIso(date, addMinutes(time, minutes));
    moved = !row || new Date(row.starts_at).getTime() !== new Date(patch.starts_at as string).getTime() || new Date(row.ends_at).getTime() !== new Date(patch.ends_at as string).getTime();
  }
  // Dời buổi: không cho trùng giờ với buổi khác của lớp hoặc của người dạy.
  if (moved && row) {
    const slot = { starts_at: patch.starts_at as string, ends_at: patch.ends_at as string };
    const teacher = (f.has("teacher_id") ? (patch.teacher_id as string | null) : row.teacher_id) ?? null;
    const dayStart = vnIso(date, "00:00");
    const dayEnd = vnIso(addDaysIso(date), "00:00");
    const { data: same } = await db
      .from("class_sessions")
      .select("id, class_id, seq, starts_at, ends_at, teacher_id, status")
      .eq("coach_id", coachId)
      .neq("status", "huy")
      .neq("id", id)
      .gte("starts_at", dayStart)
      .lt("starts_at", dayEnd);
    const clash = ((same ?? []) as Pick<SessionRow, "id" | "class_id" | "seq" | "starts_at" | "ends_at" | "teacher_id">[]).find(
      (x) => overlaps(slot, x) && ((row.class_id && x.class_id === row.class_id) || (teacher && x.teacher_id === teacher)),
    );
    if (clash) {
      const what = clash.class_id === row.class_id ? `buổi ${clash.seq ?? ""} của lớp`.replace("  ", " ") : "một buổi khác của người dạy";
      fail(`Trùng giờ với ${what} (${dmy(vnDate(clash.starts_at))} ${vnTime(clash.starts_at)}–${vnTime(clash.ends_at)}). Chọn ngày hoặc giờ khác.`);
    }
  }
  const status = str(f, "status");
  if (["du-kien", "da-day", "huy"].includes(status)) {
    patch.status = status;
    patch.completed_at = status === "da-day" ? new Date().toISOString() : null;
  }
  const { error } = await db.from("class_sessions").update(patch).eq("id", id).eq("coach_id", coachId);
  if (error) throw error;
  // Dời buổi của lớp: đánh số lại theo ngày, nội dung đi theo thứ tự buổi (không đi theo ngày).
  if (row?.class_id && row.kind === "day" && moved) await renumberClass(db, coachId, row.class_id);
  refresh();
  const back = backTo(f);
  if (back) redirect(back);
}

/** Sắp xếp lại thứ tự buổi của khoá (khoá bị dời trước khi có đánh số tự động, 03/12/2026). */
export async function reorderClassSessions(f: FormData) {
  const { coachId, db } = await ctx("lop-sua");
  const classId = str(f, "class_id");
  await renumberClass(db, coachId, classId);
  refresh();
  const back = backTo(f);
  if (back) redirect(back);
}

/** Đánh số lại các buổi của lớp sau khi dời (xem renumberSessions). */
async function renumberClass(db: Db, coachId: string, classId: string) {
  const { data } = await db.from("class_sessions").select("*").eq("class_id", classId).eq("coach_id", coachId);
  const fixes = renumberSessions((data ?? []) as SessionRow[]);
  const anyFree = ((data ?? []) as SessionRow[]).some((x) => x.is_free);
  for (const x of fixes) {
    const { error } = await db
      .from("class_sessions")
      .update({ seq: x.seq, topic: x.topic, plan: x.plan, ...(anyFree ? { is_free: x.is_free } : {}) })
      .eq("id", x.id)
      .eq("coach_id", coachId);
    if (error) console.error("renumberClass", error);
  }
}

// ---------------------------------------------------------------- điểm danh + nhận xét
export async function markAttendance(f: FormData) {
  const { session, coachId, db } = await ctx("diem-danh");
  const sessionId = str(f, "session_id");
  const studentId = str(f, "student_id");
  const status = str(f, "status") as AttendanceStatus | "";
  if (!status) {
    const { error } = await db.from("attendance").delete().eq("session_id", sessionId).eq("student_id", studentId).eq("coach_id", coachId);
    if (error) throw error;
  } else if (["co-mat", "vang", "bao-nghi"].includes(status)) {
    const { error } = await db
      .from("attendance")
      .upsert({ session_id: sessionId, student_id: studentId, coach_id: coachId, status, marked_by: session.userId, marked_at: new Date().toISOString() });
    if (error) throw error;
  }
  // Điểm danh từ trang khoá học (popup) hoặc trang buổi: làm mới cả hai khu.
  refresh();
}

export async function saveFeedback(_p: FormState, f: FormData): Promise<FormState> {
  const { session, coachId, db } = await ctx("diem-danh");
  // Nhận xét học viên là việc của coach (khu Coach); trung tâm chỉ điểm danh hộ (03/12/2026).
  if (session.zone !== "coach") return { message: "Nhận xét học viên do coach viết ở khu Coach." };
  const sessionId = str(f, "session_id");
  // Chỉ người đứng lớp buổi đó (kể cả dạy thay) viết nhận xét (chủ sản phẩm 05/12/2026).
  const { data: row } = await db.from("class_sessions").select("teacher_id, classes(main_coach_id)").eq("id", sessionId).maybeSingle();
  const main = (row?.classes as { main_coach_id: string | null } | { main_coach_id: string | null }[] | null) ?? null;
  const teacher = row?.teacher_id ?? (Array.isArray(main) ? main[0]?.main_coach_id : main?.main_coach_id) ?? null;
  if (teacher !== session.userId) return { message: "Chỉ coach đứng lớp buổi này viết nhận xét." };
  const studentId = str(f, "student_id");
  const scores: Record<string, number> = {};
  for (const [key] of SKILLS) {
    const v = Number(f.get(`score_${key}`));
    if (v >= 1 && v <= 5) scores[key] = v;
  }
  const comment = opt(f, "comment", 2000);
  if (!comment && !Object.keys(scores).length) return { message: "Chấm ít nhất một kỹ năng hoặc viết vài dòng nhận xét." };
  const videoUrl = opt(f, "video_url", 300);
  if (videoUrl && !/^https:\/\//.test(videoUrl)) return { message: "Link video cần bắt đầu bằng https://" };
  const { error } = await db.from("session_feedback").upsert({
    session_id: sessionId,
    student_id: studentId,
    coach_id: coachId,
    scores,
    comment,
    video_url: videoUrl,
    homework_video_id: opt(f, "homework_video_id"),
    shared: f.get("shared") === "on",
    author_id: session.userId,
    updated_at: new Date().toISOString(),
  });
  if (error) {
    console.error("saveFeedback", error);
    return { message: "Chưa lưu được nhận xét." };
  }
  revalidatePath(`${await zoneBase()}/lich-day/${sessionId}`);
  const next = opt(f, "next_student");
  redirect(`${await zoneBase()}/lich-day/${sessionId}${next ? `?hv=${next}` : "?xong=1"}#nhan-xet`);
}

// ---------------------------------------------------------------- học viên
const DUPR_ID_HINT = "DUPR ID gồm 4–10 chữ hoặc số (mở app DUPR → nút chia sẻ → Copy DUPR ID).";
const DUPR_ID_TAKEN = "DUPR ID này đã gắn với một học viên khác của trung tâm.";
export async function createStudent(_p: FormState, f: FormData): Promise<FormState> {
  const { session: me, coachId, db } = await ctx("hoc-vien-sua");
  const name = str(f, "full_name", 80);
  if (name.length < 2) return { message: "Bạn điền họ tên học viên nhé." };
  const rawPhone = str(f, "phone");
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  if (rawPhone && !phone) return { message: "Số điện thoại cần 10 chữ số." };
  const birth = str(f, "birth_date");
  // DUPR ID không còn ở form Thêm học viên; vẫn nhận nếu nơi khác gửi.
  const duprId = f.has("dupr_id") ? cleanDuprId(f.get("dupr_id")) : null;
  if (duprId === undefined) return { message: DUPR_ID_HINT };
  const ref = await resolveReferrer(db, coachId, str(f, "referrer", 80));
  const { data, error } = await db
    .from("students")
    .insert({
      ...(duprId ? { dupr_id: duprId } : {}),
      coach_id: coachId,
      full_name: name,
      phone,
      gender: opt(f, "gender"),
      ...(opt(f, "area") ? { area: opt(f, "area", 80) } : {}),
      ...(ref.referrer_id || ref.referrer_name ? ref : {}),
      birth_date: isDate(birth) ? birth : null,
      birth_year: isDate(birth) ? Number(birth.slice(0, 4)) : int(f, "birth_year"),
      dupr_start: dec(f, "dupr"),
      dupr_current: dec(f, "dupr"),
      note: opt(f, "note", 1000),
    })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") return { message: DUPR_ID_TAKEN };
    console.error("createStudent", error);
    return { message: /referrer/.test(error.message ?? "") ? "Database chưa có cột người giới thiệu — cần chạy migration 20261219000000_referrer.sql." : "Chưa lưu được học viên." };
  }
  if (duprId) await syncDuprFromNexusZone(); // điểm DUPR mới nhất NexusZone biết cho ID này
  const classId = opt(f, "class_id");
  if (classId) {
    await enrollInternal(db, coachId, classId, data.id, opt(f, "closer_id") ?? me.userId, ref);
    const lv = Number(str(f, "level_start"));
    if (lv >= 1 && lv <= 6) await db.from("enrollments").update({ level_start: lv }).eq("coach_id", coachId).eq("class_id", classId).eq("student_id", data.id);
  }
  refresh();
  redirect(`${await zoneBase()}${classId ? `/khoa-hoc/${classId}` : `/hoc-vien/${data.id}`}`);
}

type Referrer = { referrer_id: string | null; referrer_name: string | null };
/** Người giới thiệu: trùng tên một thành viên đội thì ghi thành viên đó, không thì chỉ ghi tên. */
async function resolveReferrer(db: Db, coachId: string, raw: string): Promise<Referrer> {
  const name = raw.trim();
  if (!name) return { referrer_id: null, referrer_name: null };
  const { data } = await db.from("coach_members").select("user_id, display_name").eq("coach_id", coachId);
  const hit = ((data ?? []) as { user_id: string; display_name: string | null }[]).find((m) => (m.display_name ?? "").trim().toLowerCase() === name.toLowerCase());
  return hit ? { referrer_id: hit.user_id, referrer_name: null } : { referrer_id: null, referrer_name: name.slice(0, 80) };
}

/**
 * Sửa học viên từ danh sách (popup): thông tin cá nhân + lớp, người giới thiệu, Saler, trình độ đầu vào của đăng ký đang học.
 * Đổi lớp chỉ khi học viên chưa học buổi nào ở lớp đang xếp (sửa xếp nhầm); đã học thì chuyển lớp trong hồ sơ học viên.
 */
export async function quickUpdateStudent(_p: FormState, f: FormData): Promise<FormState> {
  const { session: me, coachId, db } = await ctx("hoc-vien-sua");
  const id = str(f, "id");
  const name = str(f, "full_name", 80);
  if (!id || name.length < 2) return { message: "Họ tên chưa đúng." };
  const rawPhone = str(f, "phone");
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  if (rawPhone && !phone) return { message: "Số điện thoại cần 10 chữ số." };
  const birth = str(f, "birth_date");
  const status = str(f, "status");
  const ref = await resolveReferrer(db, coachId, str(f, "referrer", 80));
  const { error } = await db
    .from("students")
    .update({
      full_name: name,
      phone,
      gender: opt(f, "gender"),
      area: opt(f, "area", 80),
      birth_date: isDate(birth) ? birth : null,
      ...(isDate(birth) ? { birth_year: Number(birth.slice(0, 4)) } : {}),
      ...ref,
      ...(f.has("note") ? { note: opt(f, "note", 1000) } : {}),
      ...(["dang-hoc", "da-hoc", "bao-luu", "da-nghi"].includes(status) ? { status } : {}),
    })
    .eq("id", id)
    .eq("coach_id", coachId);
  if (error) {
    console.error("quickUpdateStudent", error);
    return { message: /referrer|status_check/.test(error.message ?? "") ? "Cần chạy migration 20261219000000_referrer.sql trên database." : "Chưa lưu được." };
  }

  const classId = opt(f, "class_id");
  const lv = Number(str(f, "level_start"));
  const closer = opt(f, "closer_id");
  const { data: cur } = await db.from("enrollments").select("id, class_id").eq("coach_id", coachId).eq("student_id", id).eq("status", "dang-hoc").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (cur && classId && classId !== cur.class_id) {
    const { data: sess } = await db.from("class_sessions").select("id").eq("class_id", cur.class_id);
    const ids = new Set(((sess ?? []) as { id: string }[]).map((x) => x.id));
    const { data: att } = await db.from("attendance").select("session_id").eq("student_id", id);
    const learned = ((att ?? []) as { session_id: string }[]).some((a) => ids.has(a.session_id));
    if (learned) return { message: "Học viên đã học ở lớp hiện tại — chuyển lớp trong hồ sơ học viên.", ok: false };
    const { error: e2 } = await db.from("enrollments").update({ class_id: classId }).eq("id", cur.id).eq("coach_id", coachId);
    if (e2) {
      console.error("quickUpdateStudent class", e2);
      return { message: e2.code === "23505" ? "Học viên đã có trong lớp này." : "Chưa đổi được lớp." };
    }
  }
  if (cur) {
    await db
      .from("enrollments")
      .update({ ...ref, ...(closer ? { closer_id: closer } : {}), level_start: lv >= 1 && lv <= 6 ? lv : null })
      .eq("id", cur.id)
      .eq("coach_id", coachId);
  } else if (classId) {
    await enrollInternal(db, coachId, classId, id, closer ?? me.userId, ref);
    if (lv >= 1 && lv <= 6) await db.from("enrollments").update({ level_start: lv }).eq("coach_id", coachId).eq("class_id", classId).eq("student_id", id);
  }
  refresh();
  return { ok: true, message: "Đã lưu" };
}

type Db = Awaited<ReturnType<typeof serverClient>>;
async function enrollInternal(db: Db, coachId: string, classId: string, studentId: string, closerId: string, referrer?: Referrer) {
  const { data } = await db.from("classes").select("*").eq("id", classId).eq("coach_id", coachId).maybeSingle();
  const cls = data as { price: number | null; course_id: string | null; paid_sessions?: number | null; free_sessions?: number | null } | null;
  if (!cls) return;
  // Người giới thiệu: chưa truyền thì lấy theo hồ sơ học viên.
  if (!referrer) {
    const { data: st } = await db.from("students").select("*").eq("id", studentId).eq("coach_id", coachId).maybeSingle();
    const r = st as { referrer_id?: string | null; referrer_name?: string | null } | null;
    referrer = { referrer_id: r?.referrer_id ?? null, referrer_name: r?.referrer_name ?? null };
  }
  let total: number | null = null;
  // Lớp tạo từ form có học phí: gói = buổi tính phí + buổi tặng; học phí mỗi buổi (đem chia) = học phí ÷ buổi tính phí.
  let perSession: number | null = null;
  if (cls.paid_sessions) {
    total = cls.paid_sessions + (cls.free_sessions ?? 0);
    if (cls.free_sessions && cls.price != null) perSession = Math.floor(cls.price / cls.paid_sessions);
  } else if (cls.course_id) {
    const { data: course } = await db.from("courses").select("session_count").eq("id", cls.course_id).maybeSingle();
    total = course?.session_count ?? null;
  }
  if (total == null) {
    const { count } = await db.from("class_sessions").select("id", { count: "exact", head: true }).eq("class_id", classId).neq("status", "huy");
    total = count || null;
  }
  const { error } = await db
    .from("enrollments")
    .upsert(
      {
        coach_id: coachId,
        class_id: classId,
        student_id: studentId,
        status: "dang-hoc",
        sessions_total: total,
        price: cls.price,
        closer_id: closerId,
        ...(perSession != null ? { price_per_session: perSession } : {}),
        ...(referrer && (referrer.referrer_id || referrer.referrer_name) ? referrer : {}),
      },
      { onConflict: "class_id,student_id" },
    );
  if (error) throw error;
  await db.from("students").update({ status: "dang-hoc" }).eq("id", studentId).eq("coach_id", coachId);
}

export async function enrollStudent(f: FormData) {
  const { session: me, coachId, db } = await ctx("lop-sua");
  const classId = str(f, "class_id");
  const studentId = str(f, "student_id");
  if (!classId || !studentId) return;
  await enrollInternal(db, coachId, classId, studentId, opt(f, "closer_id") ?? me.userId);
  refresh();
  const back = backTo(f);
  if (back) redirect(back);
}

/** Sửa học phí, số buổi, phí buổi, người chốt của một đăng ký. Database tự tính lại bút toán chia tiền (tháng chưa chốt). */
export async function updateEnrollment(f: FormData) {
  const { coachId, db } = await ctx("lop-sua");
  const closer = opt(f, "closer_id");
  if (closer) {
    const { data: m } = await db.from("coach_members").select("roles").eq("coach_id", coachId).eq("user_id", closer).maybeSingle();
    const roles: string[] = m?.roles ?? [];
    if (!roles.some((r) => r === "chu" || r === "quan-ly" || r === "sale")) throw new Error("Người chốt phải là sale hoặc quản lý.");
  }
  const { error } = await db
    .from("enrollments")
    .update({ price: int(f, "price"), sessions_total: int(f, "sessions_total"), price_per_session: int(f, "price_per_session"), closer_id: closer })
    .eq("id", str(f, "id"))
    .eq("coach_id", coachId);
  if (error) throw error;
  refresh();
  const back = backTo(f);
  if (back) redirect(back);
}

/** Bảo lưu / học tiếp một đăng ký (popup học viên ở trang khoá học, 03/12/2026). Bảo lưu thì không vào danh sách điểm danh. */
export async function holdEnrollment(f: FormData) {
  const { coachId, db } = await ctx("lop-sua");
  const status = str(f, "status");
  if (status !== "bao-luu" && status !== "dang-hoc") throw new Error("Trạng thái không hợp lệ.");
  const { error } = await db.from("enrollments").update({ status }).eq("id", str(f, "id")).eq("coach_id", coachId).in("status", ["dang-hoc", "bao-luu"]);
  if (error) throw error;
  refresh();
  const back = backTo(f);
  if (back) redirect(back);
}

export async function unenroll(f: FormData) {
  const { coachId, db } = await ctx("lop-sua");
  const { error } = await db.from("enrollments").update({ status: "nghi" }).eq("id", str(f, "id")).eq("coach_id", coachId);
  if (error) throw error;
  refresh();
  const back = backTo(f);
  if (back) redirect(back);
}

export async function updateStudent(_p: FormState, f: FormData): Promise<FormState> {
  const { coachId, db } = await ctx("hoc-vien-sua");
  const id = str(f, "id");
  const name = str(f, "full_name", 80);
  if (name.length < 2) return { message: "Họ tên chưa đúng." };
  const rawPhone = str(f, "phone");
  const phone = rawPhone ? normalizePhone(rawPhone) : null;
  if (rawPhone && !phone) return { message: "Số điện thoại cần 10 chữ số." };
  const birth = str(f, "birth_date");
  const status = str(f, "status");
  const duprId = cleanDuprId(f.get("dupr_id"));
  if (duprId === undefined) return { message: DUPR_ID_HINT };
  const { error } = await db
    .from("students")
    .update({
      dupr_id: duprId,
      full_name: name,
      phone,
      gender: opt(f, "gender"),
      ...(f.has("area") ? { area: opt(f, "area", 80) } : {}),
      birth_date: isDate(birth) ? birth : null,
      ...(isDate(birth) ? { birth_year: Number(birth.slice(0, 4)) } : {}),
      // DUPR tay chỉ sửa ở mục DUPR; form hồ sơ không còn hai ô này (trình độ coach chấm theo khoá).
      ...(f.has("dupr_start") ? { dupr_start: dec(f, "dupr_start") } : {}),
      ...(f.has("dupr_current") ? { dupr_current: dec(f, "dupr_current") } : {}),
      note: opt(f, "note", 1000),
      ...(["dang-hoc", "da-hoc", "bao-luu", "da-nghi"].includes(status) ? { status } : {}),
    })
    .eq("id", id)
    .eq("coach_id", coachId);
  if (error) {
    if (error.code === "23505") return { message: DUPR_ID_TAKEN };
    console.error("updateStudent", error);
    return { message: "Chưa lưu được." };
  }
  if (duprId && duprId !== cleanDuprId(f.get("dupr_id_old"))) await syncDuprFromNexusZone();
  refresh();
  return { ok: true, message: "Đã lưu" };
}

/** Tốt nghiệp khoá: DUPR cuối, nhận xét tổng kết, video tổng kết. */
export async function graduate(_p: FormState, f: FormData): Promise<FormState> {
  const { coachId, db } = await ctx("hoc-vien-sua");
  const enrollmentId = str(f, "enrollment_id");
  const studentId = str(f, "student_id");
  const dupr = f.has("final_dupr") ? dec(f, "final_dupr") : null;
  const levelEnd = str(f, "level_end") ? Number(str(f, "level_end")) : null;
  const video = opt(f, "final_video_url", 300);
  if (video && !/^https:\/\//.test(video)) return { message: "Link video cần bắt đầu bằng https://" };
  const { error } = await db
    .from("enrollments")
    .update({
      status: "tot-nghiep",
      ...(dupr != null ? { final_dupr: dupr } : {}),
      ...(levelEnd != null && levelEnd >= 1 && levelEnd <= 6 ? { level_end: levelEnd } : {}),
      final_note: opt(f, "final_note", 1000),
      final_video_url: video,
      graduated_at: new Date().toISOString(),
    })
    .eq("id", enrollmentId)
    .eq("coach_id", coachId);
  if (error) {
    console.error("graduate", error);
    return { message: "Chưa lưu được." };
  }
  const { count } = await db.from("enrollments").select("id", { count: "exact", head: true }).eq("student_id", studentId).eq("status", "dang-hoc");
  await db
    .from("students")
    .update({ ...(dupr != null ? { dupr_current: dupr } : {}), ...(count ? {} : { status: "da-hoc" }) })
    .eq("id", studentId)
    .eq("coach_id", coachId);
  refresh();
  redirect(`${await zoneBase()}/hoc-vien/${studentId}?chung_nhan=${enrollmentId}#chung-nhan`);
}

export async function markBirthdayGift(f: FormData) {
  const { coachId, db } = await ctx("hoc-vien-sua");
  const year = Number(str(f, "year"));
  const { error } = await db.from("students").update({ birthday_gift_year: f.get("undo") ? null : year }).eq("id", str(f, "id")).eq("coach_id", coachId);
  if (error) throw error;
  revalidateZones();
}

// ---------------------------------------------------------------- giờ rảnh
export async function addFreeSlot(_p: FormState, f: FormData): Promise<FormState> {
  const { coachId, db } = await ctx("lich-trung-tam");
  const weekday = Number(str(f, "weekday"));
  const start = str(f, "start_time");
  const end = str(f, "end_time");
  if (!(weekday >= 1 && weekday <= 7) || !isTime(start) || !isTime(end) || end <= start) return { message: "Giờ kết thúc phải sau giờ bắt đầu." };
  const { error } = await db.from("free_slots").insert({ coach_id: coachId, weekday, start_time: start, end_time: end, venue_id: opt(f, "venue_id"), staff_user_id: opt(f, "staff_user_id"), is_public: true });
  if (error) {
    console.error("addFreeSlot", error);
    return { message: "Chưa lưu được giờ rảnh." };
  }
  refresh();
  return { ok: true, message: "Đã thêm giờ rảnh" };
}

export async function deleteFreeSlot(f: FormData) {
  const { coachId, db } = await ctx("lich-trung-tam");
  const { error } = await db.from("free_slots").delete().eq("id", str(f, "id")).eq("coach_id", coachId);
  if (error) throw error;
  refresh();
}

/** Chốt nhu cầu: tạo học viên + ghi danh lớp (nếu chọn). */
export async function closeLead(f: FormData) {
  const { db, session } = await ctx("tuyen-sinh");
  const leadId = str(f, "id");
  const closer = opt(f, "closer_id");
  if (!closer) throw new Error("Chọn người chốt trước khi chốt.");
  const { data, error } = await db.rpc("close_lead", { p_lead: leadId, p_class: opt(f, "class_id"), p_price: int(f, "price"), p_closer: closer });
  if (error) throw error;
  refresh();
  // Người không xem được học viên (sale) ở lại trang Nhu cầu, có câu báo đã chốt — không đẩy sang trang không vào được.
  const student = `${session.base}/hoc-vien/${data}`;
  redirect(canOpen(session, student) ? student : `${session.base}/nhu-cau?id=${leadId}&chot=1#chi-tiet`);
}

// ---------------------------------------------------------------- liên kết NexusZone Play
/** Tạo mã liên kết cho học viên (quản lý đào tạo; database kiểm tra lại quyền). */
export async function createNzLinkCode(_p: { code?: string; error?: string } | null, f: FormData): Promise<{ code?: string; error?: string }> {
  const { db } = await ctx("hoc-vien-sua");
  const { data, error } = await db.rpc("create_nz_link_code", { p_student: str(f, "student_id") });
  if (error) {
    console.error("createNzLinkCode", error);
    return { error: error.message.includes("not_allowed") ? "Chỉ quản lý tạo được mã." : "Chưa tạo được mã. Bạn đã chạy migration kết nối NexusZone chưa?" };
  }
  return { code: String(data) };
}

export async function clearNzLink(f: FormData) {
  const { db } = await ctx("hoc-vien-sua");
  const { error } = await db.rpc("clear_nz_link", { p_student: str(f, "student_id") });
  if (error) throw error;
  refresh();
}

// ---------------------------------------------------------------- học bù, dời buổi do mưa
/** Câu báo lỗi học bù / dời buổi từ mã lỗi database. */
function makeupError(message: string, detail?: string): string {
  if (message.includes("not_allowed")) return "Chỉ quản lý đào tạo xếp được học bù.";
  if (message.includes("no_makeup")) return "Quy định lớp học đang đặt 0 buổi bù (không cho học bù). Sửa ở Cài đặt › Quy định lớp học.";
  if (message.includes("makeup_limit")) return `Gói này đã dùng hết ${detail ?? ""} buổi bù theo Quy định lớp học.`.replace("  ", " ");
  if (message.includes("too_late")) return `Quá hạn học bù (trong ${detail ?? ""} ngày sau buổi cuối của lớp).`.replace("  ", " ");
  if (message.includes("already_in")) return "Học viên đã có trong buổi này (buổi của chính lớp mình hoặc đã xếp bù).";
  if (message.includes("session_not_found")) return "Buổi này không xếp bù được (đã huỷ, đã qua hoặc là buổi học thử).";
  if (message.includes("bad_time")) return "Giờ buổi bù chưa hợp lệ (thời lượng 15–240 phút, không ở quá khứ).";
  if (message.includes("already_marked")) return "Học viên đã được điểm danh ở buổi bù này, không bỏ được nữa.";
  return "Chưa lưu được. Bạn đã chạy migration học bù (20261202000000_makeup_sessions.sql) chưa?";
}

/** Ghép học viên vào một buổi có sẵn của lớp khác (học bù). */
export async function addMakeup(_p: FormState, f: FormData): Promise<FormState> {
  const { db } = await ctx("hoc-vien-sua");
  const { error } = await db.rpc("add_makeup", {
    p_enrollment: str(f, "enrollment_id"), p_session: str(f, "session_id"), p_missed: opt(f, "missed_session_id"), p_note: opt(f, "note", 200),
  });
  if (error) return { message: makeupError(error.message, error.details ?? undefined) };
  refresh();
  return { ok: true, message: "Đã xếp học bù. Học viên hiện trong danh sách buổi đó và trong khu học viên." };
}

/** Tạo buổi bù riêng (1-1 / nhóm nhỏ) cho học viên. */
export async function createMakeupSession(_p: FormState, f: FormData): Promise<FormState> {
  const { db } = await ctx("hoc-vien-sua");
  const date = str(f, "date");
  const time = str(f, "time");
  if (!isDate(date) || !isTime(time)) return { message: "Chọn ngày và giờ buổi bù." };
  const { error } = await db.rpc("create_makeup_session", {
    p_enrollment: str(f, "enrollment_id"), p_starts: vnIso(date, time), p_minutes: int(f, "minutes") ?? 60,
    p_teacher: opt(f, "teacher_id"), p_venue: opt(f, "venue_id"), p_missed: opt(f, "missed_session_id"), p_note: opt(f, "note", 200),
  });
  if (error) return { message: makeupError(error.message, error.details ?? undefined) };
  refresh();
  return { ok: true, message: "Đã tạo buổi bù riêng. Buổi hiện trong lịch của coach dạy và khu học viên." };
}

export async function removeMakeup(f: FormData) {
  const { db } = await ctx("hoc-vien-sua");
  const { error } = await db.rpc("remove_makeup", { p_makeup: str(f, "makeup_id") });
  if (error) throw new Error(makeupError(error.message));
  refresh();
}

/** Huỷ buổi do mưa / sân đóng và thêm buổi thay cùng giờ tuần sau (hoặc sau buổi cuối của lớp). */
export async function rainReschedule(f: FormData) {
  const { coachId, db } = await ctx("lop-sua");
  const sessionId = str(f, "session_id");
  const { data: old } = await db.from("class_sessions").select("seq, class_id").eq("id", sessionId).eq("coach_id", coachId).maybeSingle();
  const { data, error } = await db.rpc("rain_reschedule", { p_session: sessionId, p_reason: opt(f, "reason", 200) });
  if (error) throw new Error(makeupError(error.message));
  // Buổi thay mang số của buổi bị huỷ để nội dung đi đúng thứ tự, rồi đánh số lại theo ngày.
  if (old?.class_id) {
    await db.from("class_sessions").update({ seq: old.seq }).eq("id", String(data)).eq("coach_id", coachId);
    await renumberClass(db, coachId, old.class_id);
  }
  refresh();
  redirect(old?.class_id ? `${await zoneBase()}/khoa-hoc/${old.class_id}?doi=1` : `${await zoneBase()}/lich-day/${String(data)}?doi=1`);
}

/** Ghi đã thu phí học thử của buổi học thử (vào sổ thu chi, mục Phí học thử). */
export async function recordTrialFee(f: FormData) {
  const { db } = await ctx("tuyen-sinh");
  const sessionId = str(f, "session_id");
  const { error } = await db.rpc("record_trial_fee", { p_session: sessionId, p_amount: int(f, "amount") });
  if (error) {
    const m = error.message;
    throw new Error(
      m.includes("already_paid") ? "Buổi này đã ghi phí học thử rồi." : m.includes("no_fee") ? "Chưa đặt phí học thử ở Cài đặt › Quy định lớp học." : m.includes("not_allowed") ? "Chỉ sale hoặc quản lý ghi được." : "Chưa ghi được. Bạn đã chạy migration 20261203000000_logic_fixes.sql chưa?",
    );
  }
  refresh();
  revalidatePath(`${await zoneBase()}/lich-day/${sessionId}`);
}

/** Kết quả buổi học thử (chi tiết nhu cầu): đã học xong / không đến — ghi trạng thái buổi và một dòng nhật ký của nhu cầu. */
export async function markTrial(f: FormData) {
  const { session: me, coachId, db } = await ctx("tuyen-sinh");
  const id = str(f, "session_id");
  const result = str(f, "result");
  if (!["xong", "vang"].includes(result)) return;
  const { data: s } = await db.from("class_sessions").select("id, lead_id, starts_at, kind").eq("id", id).eq("coach_id", coachId).maybeSingle();
  if (!s || s.kind !== "hoc-thu") return;
  const { error } = await db
    .from("class_sessions")
    .update(result === "xong" ? { status: "da-day", completed_at: new Date().toISOString() } : { status: "huy" })
    .eq("id", id)
    .eq("coach_id", coachId);
  if (error) throw error;
  if (s.lead_id) {
    const when = `${vnTime(s.starts_at)} ngày ${dmy(vnDate(s.starts_at), true)}`;
    await db.from("lead_notes").insert({
      coach_id: coachId,
      lead_id: s.lead_id,
      author_id: me.userId,
      kind: "hen",
      body: result === "xong" ? `Đã học xong buổi học thử (${when})` : `Không đến buổi học thử (${when})`,
    });
  }
  refresh();
}

/** Hoàn phí một đăng ký theo Quy định lớp học (ghi chi Hoàn tiền, đăng ký chuyển sang nghỉ). */
export async function refundEnrollment(_p: FormState, f: FormData): Promise<FormState> {
  const { db } = await ctx("hoc-vien-sua");
  const { data, error } = await db.rpc("refund_enrollment", { p_enrollment: str(f, "enrollment_id"), p_note: opt(f, "note", 150) });
  if (error) {
    if (error.message.includes("not_allowed")) return { message: "Chỉ quản lý đào tạo hoàn phí được." };
    if (error.message.includes("refund_not_allowed")) return { message: "Đăng ký này không đủ điều kiện hoàn phí theo Quy định lớp học." };
    console.error("refundEnrollment", error);
    return { message: "Chưa hoàn phí được. Bạn đã chạy migration 20261203000000_logic_fixes.sql chưa?" };
  }
  refresh();
  return { ok: true, message: `Đã ghi hoàn ${Number(data).toLocaleString("vi-VN")} đ vào Sổ thu chi và cho đăng ký nghỉ. Nhớ chuyển khoản cho học viên.` };
}

/** Tạo (hoặc đổi) mã QR điểm danh của buổi. */
export async function checkinCode(f: FormData) {
  const { db } = await ctx("diem-danh");
  const sessionId = str(f, "session_id");
  const { error } = await db.rpc("session_checkin_code", { p_session: sessionId, p_rotate: str(f, "rotate") === "1" });
  if (error) throw new Error(error.message.includes("not_allowed") ? "Chỉ người dạy, trợ giảng của buổi hoặc quản lý tạo được mã." : "Chưa tạo được mã. Bạn đã chạy migration 20261208000000_qr_checkin.sql chưa?");
  refresh();
  revalidatePath(`${await zoneBase()}/lich-day/${sessionId}`);
}

/** Coach chấm trình độ đầu / cuối khoá cho một đăng ký (hàm set_enrollment_level kiểm tra quyền: coach dạy lớp hoặc quản lý). */
export async function setEnrollmentLevel(_p: FormState, f: FormData): Promise<FormState> {
  const { db } = await ctx("hoc-vien");
  const num = (k: string) => {
    const v = str(f, k);
    return v ? Number(v) : null;
  };
  const { error } = await db.rpc("set_enrollment_level", { p_enrollment: str(f, "enrollment_id"), p_start: num("level_start"), p_end: num("level_end") });
  if (error) return { message: error.message.includes("not_allowed") ? "Chỉ coach dạy lớp này hoặc quản lý đào tạo chấm được." : "Chưa lưu được trình độ." };
  revalidateZones();
  return { ok: true, message: "Đã lưu trình độ." };
}

/**
 * Xoá học viên (quản lý). Xoá luôn gói / điểm danh / nhận xét / học bù của học viên; tiền đã thu vẫn nằm trong Sổ thu chi
 * (không gắn tên nữa) và phần đã chia giữ nguyên.
 */
export async function deleteStudent(f: FormData) {
  const { coachId, db } = await ctx("hoc-vien-sua");
  const { error } = await db.from("students").delete().eq("id", str(f, "id")).eq("coach_id", coachId);
  if (error) {
    console.error("deleteStudent", error);
    throw new Error("Chưa xoá được học viên.");
  }
  refresh();
  redirect(`${await zoneBase()}/hoc-vien`);
}
