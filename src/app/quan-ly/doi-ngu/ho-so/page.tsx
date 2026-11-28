import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { TeamProfileForm } from "@/components/settings/team-profile-form";
import { requireOwner } from "@/lib/owner";
import { getMemberRows, getTeamProfiles } from "@/lib/settings-data";

export const metadata = { title: "Hồ sơ coach trên web" };

const BASE = "/quan-ly/doi-ngu/ho-so";

export default async function HoSoCoachPage({ searchParams }: { searchParams: Promise<{ id?: string; them?: string }> }) {
  const session = await requireOwner();
  const sp = await searchParams;
  const [profiles, members] = await Promise.all([getTeamProfiles(session.coach.id), getMemberRows(session.coach.id)]);
  const editing = profiles.find((p) => p.id === sp.id) ?? null;
  const showForm = Boolean(editing || sp.them);
  const nextSort = profiles.reduce((m, p) => Math.max(m, p.sort), -1) + 1;

  return (
    <>
      <PageHead icon="team" color="teal" title="Hồ sơ coach trên web" sub={`${profiles.length} coach · hiện ở tab Đội ngũ của trang công khai`}>
        <Link href={`${BASE}?them=1#form-coach`} className="btn primary">
          <Icon name="plus" /> Thêm coach
        </Link>
      </PageHead>
      <div className="grid items-start gap-4 *:min-w-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        <section className="card">
          <h2 className="h2">Đội ngũ trên web</h2>
          {profiles.length === 0 && <div className="text-muted">Chưa có hồ sơ coach nào. Nếu vừa cập nhật web, hãy chạy migration đội ngũ coach trong Supabase.</div>}
          {profiles.map((p) => (
            <Link key={p.id} href={`${BASE}?id=${p.id}#form-coach`} scroll={false} className={`divide-row flex items-center gap-3 py-2.5 ${p.id === editing?.id ? "font-bold" : ""}`}>
              <Avatar name={p.display_name} url={p.avatar_url} size={40} />
              <div className="min-w-0 flex-1">
                <b className="block truncate">{p.display_name}</b>
                <div className="truncate text-[13px] text-faint">{p.title || "Coach"}{p.dupr != null ? ` · DUPR ${Number(p.dupr).toFixed(1)}` : ""}</div>
              </div>
              {p.is_head && <span className="pill lime">Coach trưởng</span>}
              {!p.is_public && <span className="pill n">Ẩn</span>}
            </Link>
          ))}
          <p className="mt-3 text-xs text-faint">Hồ sơ trên web là phần giới thiệu cho học viên. Quyền và tiền dạy của từng người vẫn quản lý ở Cài đặt › Phân quyền và Tài chính.</p>
        </section>
        {showForm ? (
          <TeamProfileForm
            key={editing?.id ?? "moi"}
            profile={editing}
            members={members.map((m) => ({ user_id: m.user_id, name: m.display_name ?? m.email ?? "Thành viên" }))}
            nextSort={nextSort}
          />
        ) : (
          <div className="card text-muted">Chọn một coach bên trái để sửa hồ sơ, hoặc bấm “Thêm coach”.</div>
        )}
      </div>
    </>
  );
}
