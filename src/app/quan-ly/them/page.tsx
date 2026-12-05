import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { AppearancePanel } from "@/components/appearance";
import { ActionForm, Submit } from "@/components/action-form";
import { serverClient } from "@/lib/supabase/server";
import { saveMyBirthDate } from "../_actions/me";
import { Icon, Tile } from "@/components/icon";
import { requireSession } from "@/lib/auth";
import { menuFor, menuOf, sectionsOf } from "@/lib/menu";
import { roleLabel, zoneOf } from "@/lib/permissions";
import { signOut } from "../../dang-nhap/actions";

export const metadata = { title: "Thêm" };

export default async function ThemPage() {
  const session = await requireSession();
  const menu = menuFor((p) => session.perms.includes(p), menuOf(session.zone));
  const otherZones = session.zones
    .filter((z) => z !== session.zone)
    .map(zoneOf);
  // Coach điền ngày sinh ở Hồ sơ của tôi (05/12/2026: chỉ hỏi một lần); người không có hồ sơ (trợ giảng, sale, quản lý…) điền ở đây.
  const hasProfile = session.zone === "coach" && session.roles.includes("coach");
  // cột birth_date có từ 20261214000000_coach_ratings.sql
  const me = await (await serverClient()).from("coach_members").select("birth_date").eq("coach_id", session.coach.id).eq("user_id", session.userId).maybeSingle();
  const birth = me.error ? null : ((me.data as { birth_date: string | null } | null)?.birth_date ?? null);
  return (
    <>
      <PageHead
        icon="more"
        color="slate"
        title="Thêm"
        sub={`${session.memberName ?? session.email} · ${session.allRoles.map(roleLabel).join(", ")}`}
      />
      <div className="grid items-start gap-4 md:grid-cols-2">
        <div className="grid gap-4">
          {sectionsOf(session.zone).map((s) => {
            const groups = menu.filter((g) => g.section === s.key);
            if (!groups.length) return null;
            return (
              <div key={s.key} className="card" style={{ padding: 10 }}>
                <div className="mgroup" style={{ paddingTop: 4 }}>
                  {s.label}
                </div>
                {groups.map((g) => (
                  <details key={g.key} className="group">
                    <summary
                      className="mi cursor-pointer list-none"
                      style={{ padding: "10px 12px" }}
                    >
                      <Tile icon={g.icon} color={g.color} />
                      <span className="flex-1">{g.label}</span>
                      <Icon
                        name="chevron"
                        size={16}
                        className="text-faint transition-transform group-open:rotate-90"
                      />
                    </summary>
                    <div className="mb-1 ml-[26px] border-l border-line pl-[17px]">
                      {g.children.map((c) =>
                        c.href ? (
                          <Link
                            key={c.label}
                            href={c.href}
                            className="mi"
                            style={{ padding: "9px 10px" }}
                          >
                            {c.label}
                          </Link>
                        ) : (
                          <span
                            key={c.label}
                            className="mi"
                            aria-disabled="true"
                            style={{
                              padding: "9px 10px",
                              color: "var(--color-faint)",
                            }}
                          >
                            {c.label}
                            <span
                              className="pill n ml-auto"
                              style={{ fontSize: 10 }}
                            >
                              Sắp có
                            </span>
                          </span>
                        ),
                      )}
                    </div>
                  </details>
                ))}
              </div>
            );
          })}
        </div>
        <div className="grid content-start gap-4">
          <div className="card grid content-start gap-3">
            <h2 className="h2 mb-0">Tài khoản</h2>
            <div className="text-muted">{session.email}</div>
            <div className="flex flex-wrap gap-2">
              {otherZones.map((z) => (
                <Link key={z.value} href={z.href} className="btn navy">
                  Sang khu {z.label}
                </Link>
              ))}
              {session.student && (
                <Link href="/hoc-vien" className="btn navy">
                  Sang khu Học viên
                </Link>
              )}
              <Link href="/" className="btn ghost">
                Xem trang công khai
              </Link>
              <form action={signOut}>
                <button className="btn danger">
                  <Icon name="out" /> Đăng xuất
                </button>
              </form>
            </div>
          </div>
          {!me.error && !hasProfile && (
          <div className="card">
            <h2 className="h2">Ngày sinh</h2>
            <ActionForm action={saveMyBirthDate} className="flex flex-wrap items-end gap-3">
              <div className="field">
                <label htmlFor="my_birth">Ngày sinh của bạn</label>
                <input id="my_birth" name="birth_date" type="date" className="input" defaultValue={birth ?? ""} />
              </div>
              <Submit className="btn primary">Lưu</Submit>
            </ActionForm>
            <p className="sub mt-2">Hiện ở thẻ Sinh nhật trên trang Tổng quan để cả đội cùng chúc.</p>
          </div>
        )}
        <div className="card" id="giao-dien">
            <h2 className="h2">Giao diện</h2>
            <AppearancePanel />
          </div>
        </div>
      </div>
    </>
  );
}
