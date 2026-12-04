import "server-only";
import type { CourseOption, PostAdmin, ReviewAdmin, VideoAdmin, VideoGroupAdmin } from "@/lib/content-types";
import { mergeTemplates, type MessageTemplate } from "@/lib/message-templates";
import type { CourseAdmin, InviteRow, MemberRow, VenueAdmin } from "@/lib/settings-types";
import { serverClient } from "@/lib/supabase/server";
import { readRules } from "@/lib/venue-price";
import type { TeamProfile } from "@/lib/types";
import type { AdmissionPlan } from "@/lib/admission-plans";

// Đọc dữ liệu cho Cài đặt và Nội dung theo phiên đăng nhập (RLS quyết định quyền).

export async function getAdminVenues(coachId: string): Promise<VenueAdmin[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase
    .from("venues")
    .select("*")
    .eq("coach_id", coachId)
    .order("sort")
    .order("created_at");
  if (error) throw error;
  // price_rules có từ migration 20261127000000_venue_prices.sql; chưa chạy thì coi như chưa có bảng giá.
  return (data as (VenueAdmin & { price_rules?: unknown })[]).map((v) => ({ ...v, price_rules: readRules(v.price_rules) }));
}

export async function getCourseTemplates(coachId: string): Promise<CourseAdmin[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase.from("courses").select("*").eq("coach_id", coachId).order("sort").order("created_at");
  if (error) throw error;
  return data as CourseAdmin[];
}

export async function getCourseOptions(coachId: string): Promise<CourseOption[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase.from("courses").select("id, title").eq("coach_id", coachId).order("sort").order("created_at");
  if (error) throw error;
  return data;
}

export async function getMemberRows(coachId: string): Promise<MemberRow[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase
    .from("coach_members")
    .select("*")
    .eq("coach_id", coachId)
    .order("created_at");
  if (error) throw error;
  return data.map((m) => ({
    ...m,
    commission_pct: Number(m.commission_pct),
    roles: m.roles?.length ? m.roles : m.role === "owner" ? ["chu", "coach"] : [m.role],
  })) as MemberRow[];
}

/** Tài khoản NexusZone của đội ngũ (tên đăng nhập, do trung tâm tạo hay có sẵn), theo nz_user_id. */
export async function getStaffAccounts(coachId: string): Promise<Map<string, { username: string | null; created_by_academy: boolean }>> {
  const supabase = await serverClient();
  const { data, error } = await supabase.from("staff_accounts").select("nz_user_id, username, created_by_academy").eq("coach_id", coachId).is("removed_at", null);
  // Database chưa chạy migration tài khoản đội ngũ: chưa có gì.
  if (error) return new Map();
  return new Map(data.map((r) => [r.nz_user_id as string, { username: r.username as string | null, created_by_academy: Boolean(r.created_by_academy) }]));
}

/** Lời mời chưa được nhận. */
export async function getPendingInvites(coachId: string): Promise<InviteRow[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase
    .from("member_invites")
    .select("*")
    .eq("coach_id", coachId)
    .is("accepted_at", null)
    .order("created_at");
  if (error) throw error;
  return data.map((i) => ({ ...i, roles: i.roles?.length ? i.roles : [i.role] })) as InviteRow[];
}

export async function getMessageTemplates(coachId: string): Promise<MessageTemplate[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase.from("message_templates").select("key, title, body, enabled").eq("coach_id", coachId);
  if (error) throw error;
  return mergeTemplates(data);
}

export async function getAdminVideoGroups(coachId: string): Promise<VideoGroupAdmin[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase.from("video_groups").select("id, slug, name, sort").eq("coach_id", coachId).order("sort").order("name");
  if (error) throw error;
  return data;
}

export async function getAdminVideos(coachId: string): Promise<VideoAdmin[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase
    .from("videos")
    .select("id, group_id, title, youtube_id, description, level, published_on, duration_text, course_id, visibility, sort")
    .eq("coach_id", coachId)
    .order("sort")
    .order("created_at");
  if (error) throw error;
  return data as VideoAdmin[];
}

export async function getAdminPosts(coachId: string): Promise<PostAdmin[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase
    .from("posts")
    .select("*")
    .eq("coach_id", coachId)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return data as PostAdmin[];
}

export async function getAdminReviews(coachId: string): Promise<ReviewAdmin[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase
    .from("reviews")
    .select("id, author_name, rating, body, course_id, is_pinned, is_public, created_at")
    .eq("coach_id", coachId)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data as ReviewAdmin[];
}

/** Mọi hồ sơ coach của trung tâm (kể cả đang ẩn), Coach trưởng đứng đầu. */
/** Hồ sơ công khai gắn với tài khoản này (null: chưa có, hoặc chưa chạy migration). */
export async function getMyTeamProfile(coachId: string, userId: string): Promise<TeamProfile | null> {
  const supabase = await serverClient();
  const { data, error } = await supabase
    .from("team_profiles")
    .select("*")
    .eq("coach_id", coachId)
    .eq("user_id", userId)
    .order("is_head", { ascending: false })
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (error) console.error("getMyTeamProfile", error);
  return (data as TeamProfile | null) ?? null;
}

export async function getTeamProfiles(coachId: string): Promise<TeamProfile[]> {
  const supabase = await serverClient();
  const { data, error } = await supabase
    .from("team_profiles")
    .select("*")
    .eq("coach_id", coachId)
    .order("is_head", { ascending: false })
    .order("sort")
    .order("created_at");
  // Bảng có từ migration 20261129000000_academy_team_profiles.sql; chưa chạy thì trả rỗng.
  if (error) {
    console.error("getTeamProfiles", error);
    return [];
  }
  return data as TeamProfile[];
}

/** Lịch tuyển sinh (mới nhất trước). `ready` = false khi chưa chạy migration 20270101000000_admission_plans.sql. */
export async function getAdmissionPlans(coachId: string): Promise<{ plans: AdmissionPlan[]; ready: boolean }> {
  const supabase = await serverClient();
  const { data, error } = await supabase.from("admission_plans").select("*").eq("coach_id", coachId).order("month", { ascending: false }).order("updated_at", { ascending: false });
  if (error) {
    console.error("getAdmissionPlans", error);
    return { plans: [], ready: false };
  }
  return { plans: data as AdmissionPlan[], ready: true };
}
