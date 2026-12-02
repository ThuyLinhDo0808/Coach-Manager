import Link from "next/link";
import { LogoMark } from "@/components/public-shell";
import { AdminMenu, AdminTabs, Crumbs, PanelTitle, RailNav, SubTabs, ZoneSwitch } from "@/components/admin-nav";
import { Avatar } from "@/components/avatar";
import { Icon, Tile, type IconName } from "@/components/icon";
import type { Session } from "@/lib/auth";
import { roleLabel, zoneOf } from "@/lib/permissions";
import { dayLabel, vnDate } from "@/lib/time";

export function AdminShell({ session, newLeads, children }: { session: Session; newLeads: number; children: React.ReactNode }) {
  const { coach } = session;
  const { perms, zone, base } = session;
  const zones: { value: string; label: string; href: string }[] = session.zones.map(zoneOf).map(({ value, label, href }) => ({ value, label, href }));
  if (session.student) zones.push({ value: "hoc-vien", label: "Học viên", href: "/hoc-vien" });
  const title = zone === "coach" ? "Khu Coach" : "Khu quản lý";
  const who = session.memberName ?? session.email;
  const roles = session.roles.map(roleLabel).join(", ");
  const today = vnDate();
  const mobileTop = (
    <div className="mtop">
      <Link href={base} className="logo">
        <LogoMark name={coach.display_name} url={coach.avatar_url} />
        {zoneOf(zone).label}
      </Link>
      <Link href={`${base}/them`} aria-label="Tài khoản">
        <Avatar name={who} size={34} soft />
      </Link>
    </div>
  );
  const topbar = (crumbs: React.ReactNode) => (
    <header className="topbar">
      {crumbs}
      <div className="flex items-center gap-2.5">
        <span className="datepill">
          <Icon name="cal" size={16} /> {dayLabel(today)}/{today.slice(0, 4)}
        </span>
        <Link href={`${base}/them`} className="flex items-center gap-2.5 rounded-full py-1 pr-3 pl-1 hover:bg-white" title="Tài khoản">
          <Avatar name={who} size={36} soft />
          <span className="hidden text-[14px] font-medium lg:inline">{who}</span>
        </Link>
      </div>
    </header>
  );

  // Khu Coach (mẫu Tutelo): thanh biểu tượng hẹp + khung trắng bo lớn; mục con hiện thành dải tab trên trang.
  if (zone === "coach") {
    return (
      <div className="app railed">
        <aside className="rail" aria-label="Menu coach">
          <Link href={base} className="mb-4 !h-auto !w-auto !rounded-[12px] hover:!bg-transparent" title={coach.display_name}>
            <LogoMark name={coach.display_name} url={coach.avatar_url} />
          </Link>
          <RailNav perms={perms} zone={zone} />
        </aside>
        <div className="panel">
          {mobileTop}
          <header className="topbar">
            <div className="flex min-w-0 items-center gap-6">
              <PanelTitle perms={perms} zone={zone} />
              <span className="searchpill hide-m">
                <Icon name="cal" size={17} /> {dayLabel(today)}/{today.slice(0, 4)}
              </span>
            </div>
            <div className="flex items-center gap-3">
              {zones.length > 1 && <ZoneSwitch zones={zones} zone={zone} compact />}
              <Link href={`${base}/lich-day/cua-toi`} className="roundbtn" title="Lịch dạy của tôi" aria-label="Lịch dạy của tôi">
                <Icon name="cal" size={19} />
              </Link>
              <Link href={`${base}/them`} className="flex items-center gap-2.5 rounded-full py-1 pr-2 pl-1" title="Tài khoản">
                <Avatar name={who} size={42} soft />
                <span className="hidden text-[15px] font-semibold lg:inline">{who}</span>
              </Link>
            </div>
          </header>
          <main className="main">
            <SubTabs perms={perms} zone={zone} always />
            {children}
          </main>
        </div>
        <AdminTabs perms={perms} zone={zone} />
      </div>
    );
  }

  return (
    <div className="app">
      <aside className="side">
        <Link href={base} className="club">
          <LogoMark name={coach.display_name} url={coach.avatar_url} />
          <div className="min-w-0">
            <b className="block truncate">{coach.display_name}</b>
            <small>{title}</small>
          </div>
        </Link>
        <ZoneSwitch zones={zones} zone={zone} />
        <AdminMenu perms={perms} newLeads={newLeads} zone={zone} />
        <Link href={`${base}/them`} className="me" title="Tài khoản & đăng xuất">
          <Avatar name={who} size={36} soft />
          <span className="min-w-0 flex-1">
            <b className="truncate">{who}</b>
            <small className="truncate">{roles || title}</small>
          </span>
          <Icon name="out" size={16} className="text-faint" />
        </Link>
      </aside>
      <div className="min-w-0">
        {mobileTop}
        {topbar(<Crumbs perms={perms} zone={zone} />)}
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
