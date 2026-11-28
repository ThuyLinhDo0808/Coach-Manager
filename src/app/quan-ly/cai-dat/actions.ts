"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { z } from "zod";
import { fieldErrors } from "@/lib/lead-schema";
import { requireOwner, saveSettings } from "@/lib/owner";
import {
  courseSchema,
  inviteSchema,
  primaryRole,
  memberSchema,
  notifySchema,
  payoutSchema,
  permissionsSchema,
  profileSchema,
  rulesSchema,
  teamProfileSchema,
  templateSchema,
  venueSchema,
} from "@/lib/settings-schema";
import { bankName, type FormState } from "@/lib/settings-types";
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
  const { data, error } = await supabase.from("coaches").update(parsed.data).eq("id", session.coach.id).select("id");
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

export async function savePayout(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = payoutSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);
  const { accept_cash, require_proof, ...bank } = parsed.data;
  const ok = await saveSettings(session.coach.id, {
    payout: { ...bank, bank_name: bankName(bank.bank_bin) },
    collect: { accept_cash, require_proof },
  });
  if (!ok) return failed("savePayout", null);
  revalidatePath("/quan-ly", "layout");
  return SAVED;
}

export async function savePermissions(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = permissionsSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);
  if (!(await saveSettings(session.coach.id, parsed.data))) return failed("savePermissions", null);
  revalidatePath("/quan-ly", "layout");
  return SAVED;
}

export async function saveNotify(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = notifySchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);
  if (!(await saveSettings(session.coach.id, { notify: parsed.data }))) return failed("saveNotify", null);
  revalidatePath(BASE, "layout");
  return SAVED;
}

export async function saveMember(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = memberSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);
  const { user_id, ...member } = parsed.data;
  if (user_id === session.userId && !member.roles.includes("chu")) {
    return { ok: false, message: "Bạn không tự bỏ vai trò Team Leader của chính mình được.", errors: { roles: "Giữ vai trò Team Leader" } };
  }

  const supabase = await serverClient();
  const { data, error } = await supabase
    .from("coach_members")
    .update({ display_name: member.display_name, roles: member.roles, role: primaryRole(member.roles) })
    .eq("coach_id", session.coach.id)
    .eq("user_id", user_id)
    .select("user_id");
  if (error?.message.includes("last_owner")) return { ok: false, message: "Đội cần ít nhất một Team Leader." };
  if (error?.message.includes("cannot_change_self")) return { ok: false, message: "Bạn không tự bỏ vai trò Team Leader của mình được." };
  if (error || !data.length) return failed("saveMember", error);
  revalidatePath("/quan-ly", "layout");
  return SAVED;
}

export async function removeMember(form: FormData) {
  const session = await requireOwner();
  const userId = String(form.get("user_id"));
  if (userId === session.userId) return; // không tự gỡ mình; database cũng chặn
  const supabase = await serverClient();
  const { error } = await supabase.from("coach_members").delete().eq("coach_id", session.coach.id).eq("user_id", userId);
  if (error && !error.message.includes("last_owner")) throw error;
  revalidatePath("/quan-ly", "layout");
  redirect(`${BASE}/thanh-vien`);
}

export async function inviteMember(_prev: FormState, payload: unknown): Promise<FormState> {
  const session = await requireOwner();
  const parsed = inviteSchema.safeParse(payload);
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await serverClient();
  const { data: existing } = await supabase
    .from("coach_members")
    .select("user_id")
    .eq("coach_id", session.coach.id)
    .eq("email", parsed.data.email)
    .limit(1);
  if (existing?.length || parsed.data.email === session.email.toLowerCase()) {
    return { ok: false, message: "Email này đã ở trong đội rồi.", errors: { email: "Đã là thành viên" } };
  }
  const { error } = await supabase
    .from("member_invites")
    .insert({ ...parsed.data, role: primaryRole(parsed.data.roles), coach_id: session.coach.id, created_by: session.userId });
  if (error?.code === "23505") return { ok: false, message: "Email này đã được mời, đang chờ nhận.", errors: { email: "Đã mời rồi" } };
  if (error) return failed("inviteMember", error);
  revalidatePath(`${BASE}/thanh-vien`);
  return { ok: true, message: `Đã ghi lời mời cho ${parsed.data.email}. Bạn gửi link tạo mật khẩu cho họ nhé.` };
}

export async function revokeInvite(form: FormData) {
  const session = await requireOwner();
  const supabase = await serverClient();
  const { error } = await supabase.from("member_invites").delete().eq("id", String(form.get("id"))).eq("coach_id", session.coach.id).is("accepted_at", null);
  if (error) throw error;
  revalidatePath(`${BASE}/thanh-vien`);
}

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
 * Đường dẫn bắt đầu bằng coach_id; database chỉ cho Team Leader của coach đó ghi.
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
