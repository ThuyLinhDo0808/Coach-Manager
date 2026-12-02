import Link from "next/link";
import { LogoMark } from "@/components/public-shell";
import { AdminMenu, AdminTabs, Crumbs, PanelTitle, RailNav, SubTabs, ZoneSwitch } from "@/components/admin-nav";
import { Avatar } from "@/components/avatar";
import { RailToggle } from "@/components/rail-toggle";
import { Icon, Tile, type IconName } from "@/components/icon";
import type { Session } from "@/lib/auth";
import { ChatPulse } from "@/components/chat-client";
import { staffPulse } from "@/app/quan-ly/_actions/chat";
import { roleLabel, zoneOf } from "@/lib/permissions";
import { dayLabel, vnDate } from "@/lib/time";

export function AdminShell({
  session,
  newLeads,
  today: todayCount,
  chat,
  children,
}: {
  session: Session;
  newLeads: number;
  today?: { live: number; left: number };
  /** Tin nhắn chưa đọc + "dấu" hộp thư (layout tính bằng getStaffThreads). */
  chat?: { unread: number; sig: string };
  children: React.ReactNode;
}) {
  const { coach } = session;
  const { perms, zone, base } = session;
  const zones: { value: string; label: string; href: string }[] = session.zones.map(zoneOf).map(({ value, label, href }) => ({ value, label, href }));
  if (session.student) zones.push({ value: "hoc-vien", label: "Học viên", href: "/hoc-vien" });
  const title = zone === "coach" ? "Khu Coach" : "Khu quản lý";
  const who = session.memberName ?? session.email;
  const roles = session.roles.map(roleLabel).join(", ");
  const today = vnDate();
  // Tin nhắn chưa đọc ở hộp thư của khu này (Hỗ trợ) — số đỏ trên menu; trang tự làm mới khi có tin mới.
  const chatUnread = chat?.unread ?? 0;
  const pulse = chat && perms.includes("tin-nhan") ? <ChatPulse initial={chat.sig} check={staffPulse} seconds={10} /> : null;
  const chatLink = perms.includes("tin-nhan") ? (
    <Link href={`${base}/tin-nhan`} className="iconbtn relative" title="Hỗ trợ" aria-label={`Hỗ trợ${chatUnread ? `, ${chatUnread} tin chưa đọc` : ""}`}>
      <Icon name="chat" size={17} />
      {chatUnread > 0 && <span className="bellcount">{chatUnread}</span>}
    </Link>
  ) : null;
  const mobileTop = (
    <div className="mtop">
      <Link href={base} className="logo">
        <LogoMark name={coach.display_name} url={coach.avatar_url} />
        {zoneOf(zone).label}
      </Link>
      <span className="flex items-center gap-2">
        {chatLink}
        <Link href={`${base}/them`} aria-label="Tài khoản">
          <Avatar name={who} size={34} soft />
        </Link>
      </span>
    </div>
  );
  // Khu Coach (mẫu Tutelo): thanh biểu tượng hẹp + khung trắng bo lớn; mục con hiện thành dải tab trên trang.
  if (zone === "coach") {
    return (
      <div className="app railed">
        {pulse}
        <aside className="rail" aria-label="Menu coach">
          <RailToggle />
          <Link href={base} className="mb-4 !h-auto !w-auto !rounded-[12px] hover:!bg-transparent" title={coach.display_name}>
            <LogoMark name={coach.display_name} url={coach.avatar_url} />
          </Link>
          <RailNav perms={perms} zone={zone} chatUnread={chatUnread} />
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
              {chatLink}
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
        <AdminTabs perms={perms} zone={zone} chatUnread={chatUnread} />
      </div>
    );
  }

  return (
    <div className="app">
      {pulse}
      <aside className="side">
        <Link href={base} className="club">
          <LogoMark name={coach.display_name} url={coach.avatar_url} />
          <div className="min-w-0">
            <b className="block truncate">{coach.display_name}</b>
            <small>{title}</small>
          </div>
        </Link>
        <ZoneSwitch zones={zones} zone={zone} />
        {perms.includes("hoc-vien") && (
          <form action={`${base}/hoc-vien`} className="sidesearch" role="search">
            <Icon name="users" size={16} />
            <input name="q" placeholder="Tìm học viên…" aria-label="Tìm học viên" />
          </form>
        )}
        <AdminMenu perms={perms} newLeads={newLeads} zone={zone} chatUnread={chatUnread} />
        {todayCount && (
          <Link href={`${base}/lich-day${perms.includes("lich-trung-tam") ? "" : "/cua-toi"}`} className="livecard">
            <span className="flex items-center gap-2">
              <i className={todayCount.live ? "on" : ""} />
              <b>{todayCount.live}</b> buổi đang dạy
            </span>
            <small>{todayCount.left ? `Còn ${todayCount.left} buổi hôm nay` : "Hết buổi hôm nay"}</small>
          </Link>
        )}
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
        <header className="topbar">
          <Crumbs perms={perms} zone={zone} home={coach.display_name} />
          <div className="flex items-center gap-2.5">
            <span className="datepill">
              <Icon name="cal" size={16} /> {dayLabel(today)}/{today.slice(0, 4)}
            </span>
            {perms.includes("hoc-vien") && (
              <Link href={`${base}/hoc-vien`} className="iconbtn" title="Tìm học viên" aria-label="Tìm học viên">
                <Icon name="users" size={17} />
              </Link>
            )}
            {chatLink}
            {perms.includes("tuyen-sinh") && (
              <Link href={`${base}/nhu-cau`} className="iconbtn relative" title={`${newLeads} nhu cầu mới`} aria-label={`${newLeads} nhu cầu mới`}>
                <Icon name="bell" size={17} />
                {newLeads > 0 && <span className="bellcount">{newLeads}</span>}
              </Link>
            )}
            {perms.includes("lop-sua") ? (
              <Link href={`${base}/lich-day/tao`} className="btn primary">
                <Icon name="plus" size={16} /> Tạo lịch dạy
              </Link>
            ) : perms.includes("tuyen-sinh") ? (
              <Link href={`${base}/nhu-cau?them=1`} className="btn primary">
                <Icon name="plus" size={16} /> Thêm nhu cầu
              </Link>
            ) : null}
          </div>
        </header>
        <main className="main">
          <SubTabs perms={perms} zone={zone} />
          {children}
        </main>
      </div>
      <AdminTabs perms={perms} zone={zone} chatUnread={chatUnread} />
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
