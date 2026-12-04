import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { Avatar } from "@/components/avatar";
import { TeamProfileView } from "@/components/team-profile-view";
import { requireOwner } from "@/lib/owner";
import { getTeamProfiles } from "@/lib/settings-data";

export const metadata = { title: "Hồ sơ giảng viên" };

const BASE = "/quan-ly/doi-ngu/ho-so";

/**
 * Hồ sơ giảng viên — Quản lý đào tạo chỉ xem (chủ sản phẩm 05/12/2026).
 * Mỗi coach tự tạo và sửa hồ sơ của mình ở khu Coach › Hồ sơ của tôi; database chặn quản lý sửa.
 */
export default async function HoSoCoachPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const session = await requireOwner();
  const sp = await searchParams;
  const profiles = await getTeamProfiles(session.coach.id);
  const open = profiles.find((p) => p.id === sp.id) ?? profiles[0] ?? null;

  return (
    <>
      <PageHead icon="team" color="teal" title="Hồ sơ giảng viên" sub={`${profiles.length} coach · coach tự sửa hồ sơ ở khu Coach › Hồ sơ của tôi`} />
      <div className="grid items-start gap-4 *:min-w-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <section className="card">
          <h2 className="h2">Đội ngũ trên web</h2>
          {profiles.length === 0 && <div className="text-muted">Chưa có hồ sơ coach nào. Coach tự tạo hồ sơ ở khu Coach › Hồ sơ của tôi.</div>}
          {profiles.map((p) => (
            <Link key={p.id} href={`${BASE}?id=${p.id}`} scroll={false} aria-current={p.id === open?.id ? "true" : undefined} className={`divide-row flex items-center gap-3 py-2.5 ${p.id === open?.id ? "font-bold" : ""}`}>
              <Avatar name={p.display_name} url={p.avatar_url} size={40} />
              <div className="min-w-0 flex-1">
                <b className="block truncate">{p.display_name}</b>
                <div className="truncate text-[13px] text-faint">{p.title || "Coach"}</div>
              </div>
              {p.is_head && <span className="pill lime">Coach trưởng</span>}
              {!p.is_public && <span className="pill n">Ẩn</span>}
            </Link>
          ))}
          <p className="mt-3 text-xs text-faint">Chỉ xem: mỗi coach tự viết hồ sơ của mình. Quyền và tiền dạy của từng người vẫn quản lý ở Đội ngũ và Tài chính.</p>
        </section>
        {open ? <TeamProfileView t={open} /> : <div className="card text-muted">Chưa có hồ sơ để xem.</div>}
      </div>
    </>
  );
}
