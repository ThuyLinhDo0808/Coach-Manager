"use server";

import { revalidatePath } from "next/cache";
import { revalidateZones } from "@/lib/revalidate";
import { redirect } from "next/navigation";
import { requirePerm } from "@/lib/auth";
import { fieldErrors, leadSchema, type LeadInput } from "@/lib/lead-schema";
import { zoneBase } from "@/lib/zone";
import { serverClient } from "@/lib/supabase/server";
import { LEAD_ORIGINS, LEAD_STATUSES, type LeadNoteKind, type LeadStatus } from "@/lib/types";

const PATH = "/quan-ly/nhu-cau";
const statusLabel = (s: string) => LEAD_STATUSES.find((x) => x.value === s)?.label ?? s;

async function addNote(leadId: string, body: string, kind: LeadNoteKind) {
  const session = await requirePerm("tuyen-sinh");
  const supabase = await serverClient();
  const { error } = await supabase
    .from("lead_notes")
    .insert({ coach_id: session.coach.id, lead_id: leadId, author_id: session.userId, body, kind });
  if (error) throw error;
}

export async function changeStatus(form: FormData) {
  const session = await requirePerm("tuyen-sinh");
  const id = String(form.get("id"));
  const status = String(form.get("status")) as LeadStatus;
  const lostReason = String(form.get("lost_reason") ?? "").trim();
  if (!LEAD_STATUSES.some((s) => s.value === status)) return;
  // Đã chốt chỉ qua nút Chốt (bắt buộc chọn người chốt); database cũng chặn.
  if (status === "da-chot") return;
  if (status === "khong-thanh" && !lostReason) return;

  const supabase = await serverClient();
  const patch: Record<string, unknown> = { status, lost_reason: status === "khong-thanh" ? lostReason : null };
  if (status !== "moi") patch.contacted_at = new Date().toISOString();
  const { data, error } = await supabase
    .from("leads")
    .update(patch)
    .eq("id", id)
    .eq("coach_id", session.coach.id)
    .neq("status", status)
    // Nhu cầu đã chốt không kéo về trạng thái khác (học viên, đăng ký học vẫn còn); database cũng chặn (leads_lock_closed).
    .neq("status", "da-chot")
    .select("id");
  if (error) throw error;
  if (data.length) {
    await addNote(id, `Chuyển sang "${statusLabel(status)}"${lostReason ? ` · lý do: ${lostReason}` : ""}`, "trang-thai");
  }
  revalidateZones();
}

export async function addLeadNote(form: FormData) {
  const session = await requirePerm("tuyen-sinh");
  const id = String(form.get("id"));
  const body = String(form.get("body") ?? "").trim().slice(0, 2000);
  const kind = String(form.get("kind") ?? "ghi-chu") as LeadNoteKind;
  const remindOn = String(form.get("remind_on") ?? "");
  if (!["ghi-chu", "goi", "nhan", "hen"].includes(kind)) return;
  if (!body && !remindOn) return;

  const supabase = await serverClient();
  if (/^\d{4}-\d{2}-\d{2}$/.test(remindOn) || form.has("remind_on")) {
    const { error } = await supabase
      .from("leads")
      .update({ remind_on: remindOn || null })
      .eq("id", id)
      .eq("coach_id", session.coach.id);
    if (error) throw error;
  }
  const remindText = remindOn ? `Nhắc lại ngày ${remindOn.split("-").reverse().join("/")}` : "";
  await addNote(id, [body, remindText].filter(Boolean).join(" · "), kind);
  revalidatePath(PATH);
}

export async function assignLead(form: FormData) {
  const session = await requirePerm("tuyen-sinh");
  const id = String(form.get("id"));
  const userId = String(form.get("assigned_to") ?? "") || null;
  const supabase = await serverClient();
  const { error } = await supabase.from("leads").update({ assigned_to: userId }).eq("id", id).eq("coach_id", session.coach.id);
  if (error) throw error;
  revalidatePath(PATH);
}

export type CreateState = { message: string; errors?: Record<string, string> } | null;

/** Sale nhập tay nhu cầu từ Facebook / Zalo / gặp trực tiếp. */
export async function createLead(_prev: CreateState, form: FormData): Promise<CreateState> {
  const session = await requirePerm("tuyen-sinh");
  const origin = String(form.get("origin") ?? "khac");
  const parsed = leadSchema
    .partial({ gender: true, birth_year: true })
    .safeParse({
      full_name: form.get("full_name"),
      phone: form.get("phone"),
      gender: form.get("gender") || undefined,
      birth_year: form.get("birth_year") || undefined,
      course_id: form.get("course_id") || null,
      area: form.get("area") ?? "",
      note: form.get("note") ?? "",
    });
  if (!parsed.success) return { message: "Một vài ô chưa đúng.", errors: fieldErrors(parsed.error) };
  if (!LEAD_ORIGINS.some((o) => o.value === origin)) return { message: "Nguồn chưa đúng." };

  const d = parsed.data;
  const supabase = await serverClient();
  const { data, error } = await supabase
    .from("leads")
    .insert({
      coach_id: session.coach.id,
      full_name: d.full_name,
      phone: d.phone,
      gender: d.gender ?? null,
      birth_year: d.birth_year ?? null,
      course_id: d.course_id,
      area: d.area || null,
      note: d.note || null,
      origin,
      assigned_to: session.roles.includes("sale") && !session.roles.includes("chu") ? session.userId : null,
    })
    .select("id")
    .single();
  if (error) {
    console.error("createLead", error);
    return { message: "Chưa lưu được, bạn thử lại nhé." };
  }
  revalidateZones();
  redirect(`${PATH}?id=${data.id}`);
}

/**
 * Người trực hotline / sale nhập nhu cầu bằng đúng form chuẩn 3 bước (như form công khai): hỏi học viên từng mục.
 * Trả lỗi theo ô; lưu xong mở chi tiết nhu cầu.
 */
export async function createLeadFull(input: LeadInput, origin: string): Promise<{ ok: false; message: string; errors?: Record<string, string> }> {
  const session = await requirePerm("tuyen-sinh");
  const parsed = leadSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Một vài ô chưa đúng, bạn xem lại nhé.", errors: fieldErrors(parsed.error) };
  if (!LEAD_ORIGINS.some((o) => o.value === origin)) return { ok: false, message: "Chọn nguồn nhu cầu." };
  const d = parsed.data;
  const supabase = await serverClient();
  let courseId = d.course_id;
  if (courseId) {
    const { data: c } = await supabase.from("courses").select("id").eq("id", courseId).eq("coach_id", session.coach.id).maybeSingle();
    if (!c) courseId = null;
  }
  const { data, error } = await supabase
    .from("leads")
    .insert({
      coach_id: session.coach.id,
      full_name: d.full_name,
      gender: d.gender,
      birth_year: d.birth_year,
      phone: d.phone,
      for_whom: d.for_whom,
      played_sports: d.played_sports,
      sports: d.sports,
      pickleball_duration: d.pickleball_duration || null,
      dupr: d.dupr || null,
      ...(d.dupr_id ? { dupr_id: d.dupr_id } : {}),
      self_level: d.self_level || null,
      course_id: courseId,
      interests: d.interests,
      goal: d.goal || null,
      formats: d.formats,
      styles: d.styles,
      area: d.area || null,
      availability: d.availability,
      budget: d.budget || null,
      source: d.source || null,
      note: d.note || null,
      origin,
      assigned_to: session.roles.includes("sale") && !session.roles.includes("chu") ? session.userId : null,
    })
    .select("id")
    .single();
  if (error) {
    console.error("createLeadFull", error);
    return { ok: false, message: "Chưa lưu được, bạn thử lại nhé." };
  }
  revalidateZones();
  redirect(`${await zoneBase()}/nhu-cau?id=${data.id}`);
}

/** Quản lý đào tạo xác nhận đã nhận báo chốt / đã xếp lớp. */
export async function confirmPlacement(form: FormData) {
  await requirePerm("xac-nhan-xep-lop");
  const supabase = await serverClient();
  const leadId = String(form.get("id"));
  const classId = String(form.get("class_id") ?? "") || null;
  const { error } = await supabase.rpc("confirm_lead_placement", { p_lead: leadId, p_class: classId });
  if (error) throw error;
  revalidateZones();
}

export type EditState = { ok?: boolean; message: string } | null;

/** Sửa thông tin nhu cầu (tên, SĐT, giới tính, năm sinh, khu vực, ngân sách, ghi chú). */
export async function updateLead(_p: EditState, form: FormData): Promise<EditState> {
  const session = await requirePerm("tuyen-sinh");
  const parsed = leadSchema.partial({ gender: true, birth_year: true }).safeParse({
    full_name: form.get("full_name"),
    phone: form.get("phone"),
    gender: form.get("gender") || undefined,
    birth_year: form.get("birth_year") || undefined,
    course_id: null,
    area: form.get("area") ?? "",
    note: form.get("note") ?? "",
  });
  if (!parsed.success) return { message: Object.values(fieldErrors(parsed.error))[0] ?? "Một vài ô chưa đúng." };
  const d = parsed.data;
  const supabase = await serverClient();
  const { error } = await supabase
    .from("leads")
    .update({
      full_name: d.full_name,
      phone: d.phone,
      gender: d.gender ?? null,
      birth_year: d.birth_year ?? null,
      area: d.area || null,
      budget: String(form.get("budget") ?? "").trim().slice(0, 80) || null,
      note: d.note || null,
    })
    .eq("id", String(form.get("id")))
    .eq("coach_id", session.coach.id);
  if (error) {
    console.error("updateLead", error);
    return { message: "Chưa lưu được, bạn thử lại nhé." };
  }
  revalidateZones();
  return { ok: true, message: "Đã lưu." };
}

/** Xoá nhu cầu (kèm nhật ký, offer). Học viên đã tạo từ nhu cầu này vẫn giữ. */
export async function deleteLead(form: FormData) {
  const session = await requirePerm("tuyen-sinh");
  const supabase = await serverClient();
  // Nhu cầu đã chốt không xoá được (database cũng chặn).
  const { error } = await supabase.from("leads").delete().eq("id", String(form.get("id"))).eq("coach_id", session.coach.id).neq("status", "da-chot");
  if (error) {
    console.error("deleteLead", error);
    throw new Error("Chưa xoá được nhu cầu.");
  }
  revalidateZones();
  redirect(PATH);
}
