import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { zaloHref } from "@/components/contact-links";
import { Icon } from "@/components/icon";
import { PublicTabs, StickyCta } from "@/components/public-nav";
import { initials, statText } from "@/lib/format";
import type { Coach, TeamProfile } from "@/lib/types";

/** Logo trung tâm: ảnh logo (ảnh đại diện của trung tâm) nếu có, không thì chữ viết tắt của tên. */
export function LogoMark({ name, url }: { name: string; url?: string | null }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="logo-img" />;
  }
  return <b>{initials(name)}</b>;
}

export function Logo({ name, url, href = "/" }: { name: string; url?: string | null; href?: string }) {
  return (
    <Link href={href} className="logo">
      <LogoMark name={name} url={url} />
      {name}
    </Link>
  );
}

export function PublicShell({
  coach,
  head,
  rating,
  children,
}: {
  /** Hồ sơ trung tâm (bảng coaches). */
  coach: Coach;
  /** Coach trưởng (đại diện của trung tâm), nếu có. */
  head: TeamProfile | null;
  rating: { average: number; count: number } | null;
  children: React.ReactNode;
}) {
  const zalo = zaloHref(coach.contacts);
  const stats = [
    [statText(coach.stat_hours), "giờ dạy"],
    [statText(coach.stat_students), "học viên"],
    [statText(coach.stat_courses), "khoá đã dạy"],
    [statText(coach.stat_years), "năm hoạt động"],
  ];

  return (
    <div className="pub-root">
      <header className="pub-top">
        <Logo name={coach.display_name} url={coach.avatar_url} />
        <div className="flex items-center gap-2.5">
          <Link href="/hoc-vien" prefetch={false} className="btn sm ghost" title="Lịch học, số buổi còn lại, nhận xét của coach">
            <Icon name="users" /> Khu học viên
          </Link>
          <div className="hide-m flex items-center gap-2.5">
            {zalo && (
              <a href={zalo} target="_blank" rel="noopener noreferrer" className="btn sm ghost">
                <Icon name="chat" /> Nhắn Zalo
              </a>
            )}
            <Link href="/dang-ky" className="btn sm primary">
              Đăng ký học thử
            </Link>
          </div>
        </div>
      </header>
      {coach.bg_url && <div className="pub-bg" style={{ backgroundImage: `url(${JSON.stringify(coach.bg_url)})` }} aria-hidden />}
      <div
        className={`pub-cover ${coach.cover_url ? "has-img" : ""}`}
        style={coach.cover_url ? { backgroundImage: `linear-gradient(180deg, rgba(15,27,51,.15), rgba(15,27,51,.55)), url(${JSON.stringify(coach.cover_url)})` } : undefined}
      />
      <div className="pub-wrap">
        <aside className="card pcard">
          <Avatar name={coach.display_name} url={coach.avatar_url} size={112} />
          <h1 className="text-[22px] font-extrabold">{coach.display_name}</h1>
          {coach.tagline && <div className="mt-0.5 text-[14px] text-muted">{coach.tagline}</div>}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            {coach.area && <span className="pill n">{coach.area}</span>}
            {coach.accepting_students && <span className="pill good">Đang nhận học viên</span>}
          </div>
          {rating && (
            <Link href="/danh-gia" className="mt-2 flex items-center justify-center gap-1">
              <Icon name="star" size={16} filled className="text-amber-500" />
              <b>{rating.average.toFixed(1)}</b>
              <span className="text-faint">· {rating.count} đánh giá</span>
            </Link>
          )}
          <div className="stats4">
            {stats.map(([v, l]) => (
              <div key={l} className="stat">
                <div className="v">{v}</div>
                <div className="l">{l}</div>
              </div>
            ))}
          </div>
          {head && (
            <Link href={`/doi-ngu/${head.slug}`} className="head-coach">
              <Avatar name={head.display_name} url={head.avatar_url} size={44} />
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-xs text-faint">{head.title || "Coach trưởng"}</span>
                <b className="block truncate">{head.display_name}</b>
              </span>
              {head.dupr != null && <span className="pill n">DUPR {Number(head.dupr).toFixed(1)}</span>}
            </Link>
          )}
          <div className="btns grid gap-2">
            <Link href="/dang-ky" className="btn primary" style={{ height: 48 }}>
              Đăng ký học thử
            </Link>
            {zalo && (
              <a href={zalo} target="_blank" rel="noopener noreferrer" className="btn ghost">
                <Icon name="chat" /> Nhắn Zalo
              </a>
            )}
          </div>
        </aside>
        <main className="min-w-0">
          <PublicTabs />
          {children}
        </main>
      </div>
      <footer className="mx-auto flex max-w-[1200px] flex-col items-center gap-1 px-4 pb-28 text-center text-[13px] text-faint md:flex-row md:justify-between md:px-8 md:pb-8 md:text-left">
        <span>© {new Date().getFullYear()} {coach.display_name}{coach.tagline ? ` · ${coach.tagline}` : ""}</span>
        <span className="flex items-center gap-3">
          {coach.area && <span>{coach.area}</span>}
          <Link href="/hoc-vien" prefetch={false} className="underline underline-offset-2 hover:text-ink">
            Khu học viên
          </Link>
          <Link href="/dang-nhap" prefetch={false} className="underline underline-offset-2 hover:text-ink">
            Đăng nhập đội ngũ
          </Link>
        </span>
      </footer>
      <StickyCta zalo={zalo} />
    </div>
  );
}
