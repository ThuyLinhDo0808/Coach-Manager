import { PageHead } from "@/components/admin-shell";
import { TeamDirectory, type DirRow } from "@/components/team-directory";
import { getLeads } from "@/lib/admin-data";
import { requirePerm } from "@/lib/auth";
import { monthRange } from "@/lib/money";
import { ROLES, type Role } from "@/lib/permissions";
import { getMemberRows, getPendingInvites, getStaffAccounts } from "@/lib/settings-data";
import { teachingFor } from "@/lib/teaching-data";
import { vnDate, vnIso } from "@/lib/time";

export const metadata = { title: "Danh sách đội ngũ" };

const ACTIVE = ["dang-dien-ra", "sap-dien-ra"];
const OPEN_LEAD = ["moi", "da-lien-he", "hen-hoc-thu", "cho-dong-tien"];

/**
 * Đội ngũ › Danh sách (04/12, chủ sản phẩm): toàn bộ nhân sự của trung tâm — quản lý đào tạo, cổ đông, coach, sale,
 * trợ giảng — một danh sách, lọc theo vai trò (thay các mục con Coach / Sale / Trợ giảng cũ), kèm số liệu tháng này
 * theo từng vai trò. Chỉ xem: tài khoản và vai trò do Admin NexusZone quản lý trong phần mềm NexusZone Admin.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ vai?: string }> }) {
  const session = await requirePerm("doi-ngu");
  const { vai } = await searchParams;
  const t = await teachingFor(session);
  const month = vnDate().slice(0, 7);
  const { from, to } = monthRange(month);
  const id = session.coach.id;
  const [members, invites, accounts, classes, sessions, enrollments, leads] = await Promise.all([
    getMemberRows(id), getPendingInvites(id).catch(() => []), getStaffAccounts(id),
    t.classes(), t.sessionsBetween(vnIso(from, "00:00"), vnIso(to, "00:00")), t.enrollments(), getLeads(id),
  ]);
  const done = sessions.filter((s) => s.status === "da-day");

  const stats = (uid: string, roles: Role[]): string[] => {
    const out: string[] = [];
    if (roles.some((r) => r === "coach")) {
      const main = classes.filter((c) => c.main_coach_id === uid && ACTIVE.includes(c.status));
      const taught = done.filter((s) => s.teacher_id === uid);
      const subs = taught.filter((s) => {
        const c = classes.find((x) => x.id === s.class_id);
        return c?.main_coach_id && c.main_coach_id !== uid;
      });
      out.push(`${main.length} lớp dạy chính`, `${taught.length} buổi đã dạy`);
      if (subs.length) out.push(`${subs.length} buổi dạy thay`);
    }
    if (roles.includes("tro-giang")) {
      const cls = classes.filter((c) => c.assistant_id === uid && ACTIVE.includes(c.status));
      out.push(`${cls.length} lớp được phân`, `${done.filter((s) => s.assistant_id === uid).length} buổi đã phụ`);
    }
    if (roles.includes("sale")) {
      const open = leads.filter((l) => l.assigned_to === uid && OPEN_LEAD.includes(l.status));
      const closed = leads.filter((l) => l.closer_id === uid && l.closed_at && vnDate(l.closed_at).startsWith(month));
      const regs = enrollments.filter((e) => e.closer_id === uid && e.status !== "nghi");
      out.push(`${open.length} nhu cầu đang theo`, `${closed.length} chốt tháng này`, `${regs.length} đăng ký tính 10%`);
    }
    return out;
  };

  const acc = (nz: string | null | undefined) => (nz ? accounts.get(nz) : undefined);
  const who = (m: { display_name: string | null; email: string | null; nz_user_id?: string | null }) => {
    const username = acc(m.nz_user_id)?.username ?? null;
    const name = m.display_name ?? (username ? `@${username}` : null) ?? m.email ?? "Thành viên";
    const sub = [m.display_name && username ? `@${username}` : null, m.display_name || username ? m.email : null].filter(Boolean).join(" · ") || null;
    return { name, sub };
  };
  const rows: DirRow[] = [
    ...members.map((m) => ({ key: m.user_id, ...who(m), roles: m.roles, self: m.user_id === session.userId, waiting: false, since: m.created_at, stats: stats(m.user_id, m.roles) })),
    ...invites.map((i) => ({ key: i.id, ...who(i), roles: i.roles, self: false, waiting: true, since: i.created_at, stats: [] })),
  ];
  const initial = ROLES.some((r) => r.value === vai) ? (vai as Role) : "all";

  return (
    <>
      <PageHead icon="team" color="teal" title="Danh sách" sub={`${rows.length} người · số liệu tháng ${month.slice(5)}/${month.slice(0, 4)}`} />
      <TeamDirectory rows={rows} initial={initial} />
      <p className="mt-3 text-xs text-faint">
        Coach đứng lớp nhận 50% mỗi buổi đã dạy (kể cả dạy thay); sale nhận 10% theo người chốt của từng đăng ký. Trợ giảng do trung tâm trả theo mức đặt cho từng lớp (tiền / buổi, tiền / tháng), tính riêng ngoài phần chia học phí.
      </p>
    </>
  );
}
