import Link from "next/link";
import { LogoMark } from "@/components/public-shell";
import { AdminMenu, AdminTabs, SubTabs, ZoneSwitch } from "@/components/admin-nav";
import { Avatar } from "@/components/avatar";
import { Tile, type IconName } from "@/components/icon";
import type { Session } from "@/lib/auth";
import { zoneOf } from "@/lib/permissions";

export function AdminShell({ session, newLeads, children }: { session: Session; newLeads: number; children: React.ReactNode }) {
  const { coach } = session;
  const { perms, zone, base } = session;
  const zones: { value: string; label: string; href: string }[] = session.zones.map(zoneOf).map(({ value, label, href }) => ({ value, label, href }));
  if (session.student) zones.push({ value: "hoc-vien", label: "Học viên", href: "/hoc-vien" });
  const title = zone === "coach" ? "Khu coach" : "Khu quản lý";
  return (
    <div className="app">
      <aside className="side">
        <Link href="/" className="club" title="Xem trang công khai">
          <Avatar name={coach.display_name} url={coach.avatar_url} style={{ fontSize: 13 }} />
          <div className="min-w-0">
            <b className="block truncate">{coach.display_name}</b>
            <small>{title}</small>
          </div>
        </Link>
        <ZoneSwitch zones={zones} zone={zone} />
        <AdminMenu perms={perms} newLeads={newLeads} zone={zone} />
      </aside>
      <div className="min-w-0">
        <div className="mtop">
          <Link href={base} className="logo">
            <LogoMark name={session.coach.display_name} url={session.coach.avatar_url} />{zoneOf(zone).label}
          </Link>
          <Link href={`${base}/them`} aria-label="Tài khoản">
            <Avatar name={session.memberName ?? session.email} size={32} soft />
          </Link>
        </div>
        <main className="main">
          <SubTabs perms={perms} zone={zone} />
          {children}
        </main>
      </div>
      <AdminTabs perms={perms} zone={zone} />
    </div>
  );
}

export function PageHead({ icon, color, title, sub, children }: { icon: IconName; color: string; title: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="phead">
      <div className="min-w-0">
        <h1>
          <Tile icon={icon} color={color} />
          {title}
        </h1>
        {sub && <p>{sub}</p>}
      </div>
      {children && <div className="acts">{children}</div>}
    </div>
  );
}
