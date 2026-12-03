import { BackButton } from "@/components/back-button";
import type { Metadata } from "next";
import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { LogoMark } from "@/components/public-shell";
import { RailToggle } from "@/components/rail-toggle";
import { getThreads } from "@/lib/student";
import { dayLabel, vnDate } from "@/lib/time";
import { studentSignOut } from "../actions";
import { portalContext } from "../_ui/context";
import { BottomTabs, PageMenu, PageTitle, RailLinks } from "../_ui/nav";
import { NotLinked } from "../_ui/parts";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Khu học viên", template: "%s · Khu học viên" }, robots: { index: false } };

/**
 * Khu học viên theo mẫu Tutelo: thanh biểu tượng hẹp (mọi trang) + nút menu liệt kê trang theo tên, khung trắng bo lớn,
 * thanh trên có tiêu đề trang, ngày, nút đặt lịch, tin nhắn chưa đọc, tài khoản. Chưa gắn hồ sơ học viên thì hiện ô nhập mã.
 */
export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const { me, coach, center, acc, brand, who } = await portalContext();
  const threads = center ? await getThreads() : [];
  const unread = threads.reduce((n, t) => n + Number(t.unread || 0), 0);
  const today = vnDate();
  const signOut = (
    <form action={studentSignOut}>
      <button className="iconbtn" aria-label="Đăng xuất" title="Đăng xuất">
        <Icon name="out" size={17} />
      </button>
    </form>
  );
  return (
    <div className="app railed">
      <aside className="rail" aria-label="Khu học viên">
        <RailToggle />
        <Link href="/hoc-vien" className="mb-3 !h-auto !w-auto !rounded-[12px] hover:!bg-transparent" title={brand}>
          <LogoMark name={brand} url={coach?.avatar_url} />
        </Link>
        {center && <RailLinks unread={unread} />}
      </aside>
      <div className="panel">
        <div className="mtop">
          <BackButton className="iconbtn mr-2" />
          <Link href="/hoc-vien" className="logo mr-auto min-w-0">
            <LogoMark name={brand} url={coach?.avatar_url} />
            <span className="truncate">{brand}</span>
          </Link>
          <div className="flex items-center gap-2">
            <Link href="/hoc-vien/tin-nhan" className="iconbtn relative" aria-label="Tin nhắn">
              <Icon name="bell" size={17} />
              {unread > 0 && <span className="bellcount">{unread}</span>}
            </Link>
            <PageMenu align="right" />
          </div>
        </div>
        <header className="topbar">
          <div className="flex min-w-0 items-center gap-6">
            {center ? <PageTitle /> : <div className="ptitle">Khu học viên</div>}
            <span className="searchpill">
              <Icon name="cal" size={17} /> {dayLabel(today)}/{today.slice(0, 4)}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {acc?.staff && (
              <Link href="/quan-ly" className="btn sm">
                Khu làm việc
              </Link>
            )}
            {center && (
              <Link href="/hoc-vien/giang-vien" className="roundbtn" title="Đặt lịch học" aria-label="Đặt lịch học">
                <Icon name="plus" size={19} />
              </Link>
            )}
            {center && (
              <Link href="/hoc-vien/tin-nhan" className="iconbtn relative" title="Tin nhắn" aria-label={`Tin nhắn${unread ? `, ${unread} chưa đọc` : ""}`}>
                <Icon name="bell" size={17} />
                {unread > 0 && <span className="bellcount">{unread}</span>}
              </Link>
            )}
            <Link href="/hoc-vien/cai-dat" className="flex items-center gap-2.5 pr-1" title="Cài đặt">
              <Avatar name={who} size={42} soft />
              <span className="hidden text-[15px] font-semibold lg:inline">{who}</span>
            </Link>
            {signOut}
          </div>
        </header>
        <main className="main">{center ? children : <NotLinked linked={Boolean(me.nzUserId)} />}</main>
      </div>
      {center && <BottomTabs unread={unread} />}
    </div>
  );
}
