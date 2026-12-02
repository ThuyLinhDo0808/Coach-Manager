import type { Metadata } from "next";
import { AdminShell } from "@/components/admin-shell";
import { requireSession } from "@/lib/auth";
import { staffChatBadge } from "@/lib/chat-data";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Coach", template: "%s · Coach" }, robots: { index: false } };

// Khu Coach: coach hợp tác và trợ giảng — lịch dạy, điểm danh, nhận xét, học viên lớp mình, thu nhập.
// Các trang dùng chung code với khu Quản lý (src/app/quan-ly/...); dữ liệu lọc theo khu trong teachingFor().
export default async function CoachLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  return (
    <AdminShell session={session} newLeads={0} chat={await staffChatBadge(session)}>
      {children}
    </AdminShell>
  );
}
