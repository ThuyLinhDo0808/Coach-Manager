import type { Metadata } from "next";
import { AdminShell } from "@/components/admin-shell";
import { requireSession } from "@/lib/auth";
import { staffChatBadge } from "@/lib/chat-data";
import { serverClient } from "@/lib/supabase/server";
import { addDays, nowMs, vnDate, vnIso } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Quản lý", template: "%s · Quản lý" }, robots: { index: false } };

export default async function QuanLyLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const supabase = await serverClient();
  const today = vnDate();
  const [{ count }, { data: todays }] = await Promise.all([
    supabase.from("leads").select("id", { count: "exact", head: true }).eq("coach_id", session.coach.id).eq("status", "moi"),
    supabase
      .from("class_sessions")
      .select("starts_at, ends_at, status")
      .eq("coach_id", session.coach.id)
      .gte("starts_at", vnIso(today, "00:00"))
      .lt("starts_at", vnIso(addDays(today, 1), "00:00"))
      .neq("status", "huy"),
  ]);
  // Thẻ nhỏ cuối menu (mẫu Arpeo "3 teaching now"): buổi đang dạy / còn lại hôm nay.
  const now = nowMs();
  const rows = (todays ?? []) as { starts_at: string; ends_at: string }[];
  const live = rows.filter((s) => new Date(s.starts_at).getTime() <= now && new Date(s.ends_at).getTime() >= now).length;
  const left = rows.filter((s) => new Date(s.starts_at).getTime() > now).length;
  return (
    <AdminShell session={session} newLeads={count ?? 0} today={{ live, left }} chat={await staffChatBadge(session)}>
      {children}
    </AdminShell>
  );
}
