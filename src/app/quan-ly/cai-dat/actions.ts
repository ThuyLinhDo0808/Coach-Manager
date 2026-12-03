"use server";

import { revalidatePath } from "next/cache";
import { revalidateZones } from "@/lib/revalidate";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { fieldErrors } from "@/lib/lead-schema";
import { requireOwner, saveSettings } from "@/lib/owner";
import {
  courseSchema,
  permissionsSchema,
  profileSchema,
  rulesSchema,
  teamProfileSchema,
  templateSchema,
  venueSchema,
} from "@/lib/settings-schema";
import type { FormState } from "@/lib/settings-types";
import { fitLessons, PLAN_AUDIENCES, PLAN_MINUTES } from "@/lib/course-plans";
import { readServicePrices, readTeachPrices, teachPricesError } from "@/lib/teach-price";
import { FORMATS, PROGRAMS } from "@/lib/teaching";
import { uniqueSlug } from "@/lib/slug";
import { serverClient } from "@/lib/supabase/server";

const BASE = "/quan-ly/cai-dat";
const SAVED: FormState = { ok: true, message: "Đã lưu" };
const invalid = (error: z.ZodError): FormState => ({ ok: false, message: "Một vài ô chưa đúng, bạn xem lại nhé.", errors: fieldErrors(error) });
function failed(what: string, error: unknown, message = "Chưa lưu được, bạn thử lại nhé."): FormState {
  console.error(what, error);
  return { ok: false, message };
}
/** Nội dung công khai đổi: làm mới cả trang công khai lẫn khu quản lý. */
const refresh = () => revalidatePath("/", "layout");

// ---------------------------------------------------------------- hồ sơ coach
export async function saveProfile(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = profileSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await serverClient();
  // Tên, logo, câu giới thiệu ngắn, khu vực do Admin NexusZone đặt: không gửi lên (database cũng chặn).
  const { display_name: _n, avatar_url: _a, tagline: _t, area: _r, ...rest } = parsed.data;
  void _n; void _a; void _t; void _r;
  const { data, error } = await supabase.from("coaches").update(rest).eq("id", session.coach.id).select("id");
  if (error || !data.length) return failed("saveProfile", error);
  refresh();
  return SAVED;
}

// ---------------------------------------------------------------- sân dạy
export async function saveVenue(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = venueSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);
  const { id, ...venue } = parsed.data;

  const supabase = await serverClient();
  if (id) {
    const { data, error } = await supabase.from("venues").update(venue).eq("id", id).eq("coach_id", session.coach.id).select("id");
    if (error || !data.length) return failed("saveVenue", error);
  } else {
    // Sân mới xếp cuối danh sách.
    const { count } = await supabase.from("venues").select("id", { count: "exact", head: true }).eq("coach_id", session.coach.id);
    const { error } = await supabase.from("venues").insert({ ...venue, coach_id: session.coach.id, sort: count ?? 0 });
    if (error) return failed("saveVenue", error);
  }
  refresh();
  return id ? SAVED : { ok: true, message: "Đã thêm sân" };
}

export async function deleteVenue(form: FormData) {
  const session = await requireOwner();
  const supabase = await serverClient();
  const { error } = await supabase.from("venues").delete().eq("id", String(form.get("id"))).eq("coach_id", session.coach.id);
  if (error) throw error;
  refresh();
  redirect(`${BASE}/san`);
}

// ---------------------------------------------------------------- mẫu khoá học
export async function saveCourse(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = courseSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);
  const { id, ...course } = parsed.data;

  const supabase = await serverClient();
  if (course.venue_id) {
    const { data: venue } = await supabase.from("venues").select("id").eq("id", course.venue_id).eq("coach_id", session.coach.id).maybeSingle();
    if (!venue) return { ok: false, message: "Sân đã chọn không còn nữa.", errors: { venue_id: "Bạn chọn lại sân nhé" } };
  }
  if (id) {
    // Giữ nguyên slug để link công khai cũ không hỏng.
    const { data, error } = await supabase.from("courses").update(course).eq("id", id).eq("coach_id", session.coach.id).select("id");
    if (error || !data.length) return failed("saveCourse", error);
    refresh();
    return SAVED;
  }

  const { data: taken, error: slugError } = await supabase.from("courses").select("slug").eq("coach_id", session.coach.id);
  if (slugError) return failed("saveCourse: slug", slugError);
  const slug = uniqueSlug(course.title, taken.map((c) => c.slug), 80, "khoa-hoc");
  const { data, error } = await supabase.from("courses").insert({ ...course, slug, coach_id: session.coach.id }).select("id").single();
  if (error) return failed("saveCourse", error);
  refresh();
  redirect(`${BASE}/mau-khoa?id=${data.id}`);
}

/** Tạo các khoá học chuẩn của trung tâm còn thiếu (Cơ bản, Sửa lỗi, … Lớp Kids) — dạng nháp, sửa thông tin sau. */
export async function seedPrograms() {
  const session = await requireOwner();
  const supabase = await serverClient();
  const { data: rows, error } = await supabase.from("courses").select("title, slug, sort").eq("coach_id", session.coach.id);
  if (error) throw error;
  const have = new Set(rows.map((r) => r.title.trim().toLowerCase()));
  const slugs = rows.map((r) => r.slug);
  let sort = rows.reduce((m, r) => Math.max(m, r.sort ?? 0), -1) + 1;
  const kind: Record<string, string> = {
    "Cơ bản": "co-ban",
    "Sửa lỗi": "sua-loi",
    "Nâng cao": "nang-cao",
    "Lớp học ghép": "nhom",
    "Lớp luyện cú quả": "luyen-cu",
    "Lớp luyện đánh giải": "nang-cao",
    "Lớp Kids": "kid",
  };
  const add = PROGRAMS.filter((p) => !have.has(p.toLowerCase())).map((title) => {
    const slug = uniqueSlug(title, slugs, 80, "khoa-hoc");
    slugs.push(slug);
    return { coach_id: session.coach.id, title, slug, kind: kind[title] ?? "co-ban", is_public: false, sort: sort++ };
  });
  if (add.length) {
    const { error: e2 } = await supabase.from("courses").insert(add);
    if (e2) throw e2;
  }
  refresh();
  redirect(`${BASE}/mau-khoa`);
}

// ---------------------------------------------------------------- giáo án (nhiều phiên bản / khoá)
const lessonList = courseSchema.shape.curriculum;

/** Tạo giáo án mới cho một khoá: số buổi × thời lượng × đối tượng; có thể chép nội dung từ giáo án khác rồi sửa. */
export async function createPlan(form: FormData) {
  const session = await requireOwner();
  const courseId = String(form.get("course_id") ?? "");
  const sessions = Number(form.get("sessions_other") || form.get("sessions"));
  const minutes = Number(form.get("minutes"));
  const audience = String(form.get("audience") ?? "moi");
  const from = String(form.get("copy_from") ?? "");
  const base = `${BASE.replace("/cai-dat", "")}/giao-an?id=${courseId}`;
  if (!Number.isInteger(sessions) || sessions < 1 || sessions > 60 || !PLAN_MINUTES.includes(minutes) || !PLAN_AUDIENCES.some((a) => a.value === audience)) {
    redirect(`${base}&loi=thong-tin`);
  }
  const supabase = await serverClient();
  const { data: course } = await supabase.from("courses").select("id").eq("id", courseId).eq("coach_id", session.coach.id).maybeSingle();
  if (!course) redirect(base);
  let lessons: { title: string; content: string }[] = [];
  if (from) {
    const { data: src } = await supabase.from("course_plans").select("lessons").eq("id", from).eq("coach_id", session.coach.id).maybeSingle();
    lessons = ((src?.lessons as typeof lessons) ?? []).slice();
  }
  const { data, error } = await supabase
    .from("course_plans")
    .insert({ coach_id: session.coach.id, course_id: courseId, sessions, minutes, audience, lessons: fitLessons(lessons, sessions) })
    .select("id")
    .single();
  if (error) {
    if (error.code === "23505") redirect(`${base}&loi=trung`);
    console.error("createPlan", error);
    redirect(`${base}&loi=luu`);
  }
  refresh();
  redirect(`${base}&p=${data.id}`);
}

/** Lưu nội dung từng buổi của một giáo án. Giáo án mẫu (chưa chơi thể thao, 120 phút, ít buổi nhất) chép sang khoá học để trang công khai hiện. */
export async function savePlan(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const p = (payload && typeof payload === "object" ? payload : {}) as { id?: unknown; lessons?: unknown; note?: unknown };
  const parsed = lessonList.safeParse(p.lessons);
  if (typeof p.id !== "string" || !parsed.success) return { ok: false, message: "Nội dung giáo án chưa đúng, bạn xem lại nhé." };
  const note = typeof p.note === "string" ? p.note.trim().slice(0, 200) || null : null;
  const supabase = await serverClient();
  const { data, error } = await supabase
    .from("course_plans")
    .update({ lessons: parsed.data, note, sessions: Math.max(1, parsed.data.length) })
    .eq("id", p.id)
    .eq("coach_id", session.coach.id)
    .select("course_id, minutes, audience, sessions");
  if (error || !data?.length) return failed("savePlan", error, error?.code === "23505" ? "Đã có giáo án cùng số buổi, thời lượng và đối tượng." : undefined);
  const row = data[0] as { course_id: string; minutes: number; audience: string; sessions: number };
  if (row.minutes === 120 && row.audience === "moi") {
    const { data: same } = await supabase.from("course_plans").select("id, sessions").eq("course_id", row.course_id).eq("minutes", 120).eq("audience", "moi").order("sessions").limit(1);
    if (same?.[0]?.id === p.id) await supabase.from("courses").update({ curriculum: parsed.data }).eq("id", row.course_id).eq("coach_id", session.coach.id);
  }
  refresh();
  return SAVED;
}

export async function deletePlan(form: FormData) {
  const session = await requireOwner();
  const supabase = await serverClient();
  const id = String(form.get("id") ?? "");
  const { data } = await supabase.from("course_plans").delete().eq("id", id).eq("coach_id", session.coach.id).select("course_id");
  refresh();
  redirect(`${BASE.replace("/cai-dat", "")}/giao-an${data?.[0] ? `?id=${(data[0] as { course_id: string }).course_id}` : ""}`);
}

export async function deleteCourse(form: FormData) {
  const session = await requireOwner();
  const supabase = await serverClient();
  const { error } = await supabase.from("courses").delete().eq("id", String(form.get("id"))).eq("coach_id", session.coach.id);
  if (error) throw error;
  refresh();
  redirect(`${BASE}/mau-khoa`);
}

// ---------------------------------------------------------------- các nhóm trong coaches.settings
export async function saveRules(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = rulesSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);
  if (!(await saveSettings(session.coach.id, { rules: parsed.data }))) return failed("saveRules", null);
  revalidatePath(BASE, "layout");
  return SAVED;
}

// ---------------------------------------------------------------- chi phí đào tạo
export async function saveTeachPrices(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const p = (payload && typeof payload === "object" ? payload : {}) as { prices?: unknown; services?: unknown };
  const raw = Array.isArray(p.prices) ? p.prices : [];
  const list = readTeachPrices(raw).map((x) => ({ ...x, programs: x.programs.filter((pr) => (PROGRAMS as readonly string[]).includes(pr)) }));
  if (list.length !== raw.length || list.some((x) => !FORMATS.some((f) => f.value === x.format))) return { ok: false, message: "Một vài dòng chưa đúng, bạn xem lại nhé." };
  const err = teachPricesError(list);
  if (err) return { ok: false, message: err };
  if (!(await saveSettings(session.coach.id, { teach_prices: list.slice(0, 100), service_prices: readServicePrices(p.services) }))) return failed("saveTeachPrices", null);
  revalidatePath("/", "layout");
  return SAVED;
}

// Tài khoản nhận tiền, email thông báo, tỉ lệ chia và thông tin trung tâm (tên, logo, câu giới thiệu ngắn, khu vực): chỉ Admin
// NexusZone sửa (phần mềm NexusZone Admin → hàm nz_center_*); database chặn web sửa (20261210000000_admin_only_settings.sql).

export async function savePermissions(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = permissionsSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);
  if (!(await saveSettings(session.coach.id, parsed.data))) return failed("savePermissions", null);
  revalidateZones();
  return SAVED;
}

// Thành viên & vai trò: chỉ Admin NexusZone thay đổi (phần mềm NexusZone Admin → máy chủ NexusZone → hàm nz_staff_*).
// Trên web không có thao tác tạo / gỡ / đổi vai trò.

// ---------------------------------------------------------------- mẫu tin nhắn
export async function saveTemplate(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = templateSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await serverClient();
  const { error } = await supabase
    .from("message_templates")
    .upsert({ ...parsed.data, coach_id: session.coach.id }, { onConflict: "coach_id,key" });
  if (error) return failed("saveTemplate", error);
  revalidatePath(`${BASE}/mau-tin`);
  return SAVED;
}

// ---------------------------------------------------------------- ảnh công khai
const IMAGE_KINDS = ["avatar", "bia", "nen", "gioi-thieu"] as const;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

/**
 * Tải một ảnh (đã nén ở trình duyệt) vào kho công khai "anh-cong-khai", trả đường dẫn công khai.
 * Đường dẫn bắt đầu bằng coach_id; database chỉ cho quản lý của trung tâm đó ghi.
 */
export async function uploadPublicImage(form: FormData): Promise<{ url?: string; error?: string }> {
  const session = await requireOwner();
  const kind = String(form.get("kind"));
  const file = form.get("file");
  if (!IMAGE_KINDS.includes(kind as (typeof IMAGE_KINDS)[number])) return { error: "Loại ảnh không đúng." };
  if (!(file instanceof File) || file.size === 0) return { error: "Chưa chọn ảnh." };
  if (!IMAGE_TYPES.includes(file.type)) return { error: "Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF." };
  if (file.size > 4 * 1024 * 1024) return { error: "Ảnh tối đa 4 MB." };
  const ext = file.type === "image/jpeg" ? "jpg" : file.type.split("/")[1];
  const path = `${session.coach.id}/${kind}/${crypto.randomUUID()}.${ext}`;
  const supabase = await serverClient();
  const { error } = await supabase.storage.from("anh-cong-khai").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) {
    console.error("uploadPublicImage", error);
    return { error: "Chưa tải được ảnh lên. Bạn đã chạy migration ảnh hồ sơ chưa?" };
  }
  return { url: supabase.storage.from("anh-cong-khai").getPublicUrl(path).data.publicUrl };
}

// ---------------------------------------------------------------- hồ sơ coach trên web (đội ngũ)
const TEAM = "/quan-ly/doi-ngu/ho-so";

export async function saveTeamProfile(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = teamProfileSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);
  const { id, ...profile } = parsed.data;
  const supabase = await serverClient();

  if (profile.user_id) {
    const { data: m } = await supabase.from("coach_members").select("user_id").eq("coach_id", session.coach.id).eq("user_id", profile.user_id).maybeSingle();
    if (!m) return { ok: false, message: "Tài khoản đã chọn không còn trong đội.", errors: { user_id: "Bạn chọn lại nhé" } };
  }
  // Mỗi trung tâm một Coach trưởng: chọn người mới thì bỏ dấu của người cũ trước (database cũng chặn trùng).
  if (profile.is_head) {
    let q = supabase.from("team_profiles").update({ is_head: false }).eq("coach_id", session.coach.id).eq("is_head", true);
    if (id) q = q.neq("id", id);
    const { error } = await q;
    if (error) return failed("saveTeamProfile: head", error);
  }

  if (id) {
    // Giữ nguyên slug để link hồ sơ cũ không hỏng.
    const { data, error } = await supabase
      .from("team_profiles")
      .update({ ...profile, updated_at: new Date().toISOString() })
      .eq("id", id)
      .eq("coach_id", session.coach.id)
      .select("id");
    if (error || !data.length) return failed("saveTeamProfile", error);
    refresh();
    return SAVED;
  }
  const { data: taken, error: slugError } = await supabase.from("team_profiles").select("slug").eq("coach_id", session.coach.id);
  if (slugError) return failed("saveTeamProfile: slug", slugError, "Chưa lưu được. Bạn đã chạy migration đội ngũ coach chưa?");
  const slug = uniqueSlug(profile.display_name, taken.map((t) => t.slug), 60, "coach");
  const { data, error } = await supabase.from("team_profiles").insert({ ...profile, slug, coach_id: session.coach.id }).select("id").single();
  if (error) return failed("saveTeamProfile", error);
  refresh();
  redirect(`${TEAM}?id=${data.id}`);
}

export async function deleteTeamProfile(form: FormData) {
  const session = await requireOwner();
  const supabase = await serverClient();
  const { error } = await supabase.from("team_profiles").delete().eq("id", String(form.get("id"))).eq("coach_id", session.coach.id);
  if (error) throw error;
  refresh();
  redirect(TEAM);
}
