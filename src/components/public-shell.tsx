import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { zaloHref } from "@/components/contact-links";
import { Icon } from "@/components/icon";
import { PublicTabs, StickyCta } from "@/components/public-nav";
import { ACADEMY_URL } from "@/lib/env";
import { coachMeta } from "@/components/coach-card";
import { initials, statText } from "@/lib/format";
import { sportLabel } from "@/lib/sports";
import type { Coach, TeamProfile } from "@/lib/types";

/** Logo trung tâm: ảnh logo (ảnh đại diện của trung tâm) nếu có, không thì chữ viết tắt của tên. */
export function LogoMark({ name, url }: { name: string; url?: string | null }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" className="logo-img" />;
  }
  return <b>{initials(name)}</b>;
}

export function Logo({ name, url, href = ACADEMY_URL }: { name: string; url?: string | null; href?: string }) {
  return (
    <Link href={href} className="logo">
      <LogoMark name={name} url={url} />
      {name}
    </Link>
  );
}

export function PublicShell({
  coach,
  profile,
  children,
}: {
  /** Hồ sơ trung tâm (bảng coaches): logo, tên, liên hệ, ảnh bìa, đang nhận học viên. */
  coach: Coach;
  /** Coach của trang này (team_profiles) — thẻ bên trái là hồ sơ của coach, không phải của trung tâm (chủ sản phẩm 05/12). */
  profile: TeamProfile;
  children: React.ReactNode;
}) {
  const zalo = zaloHref(coach.contacts);
  const t = profile;
  const meta = coachMeta(t);
  const stats = [
    [t.stat_hours, "giờ dạy"],
    [t.stat_students, "học viên"],
    [t.stat_courses, "khoá đã dạy"],
    [t.stat_years, "năm kinh nghiệm"],
  ].filter(([v]) => v);
  const signup = `/dang-ky?coach=${t.slug}`;

  return (
    <div className="pub-root">
      <header className="pub-top">
        <Logo name={coach.display_name} url={coach.avatar_url} />
        <div className="flex items-center gap-2.5">
          <Link href="/dang-nhap" prefetch={false} className="btn sm ghost" title="Học viên, coach và đội ngũ trung tâm">
            <Icon name="users" /> Đăng nhập
          </Link>
          <div className="hide-m flex items-center gap-2.5">
            {zalo && (
              <a href={zalo} target="_blank" rel="noopener noreferrer" className="btn sm ghost">
                <Icon name="chat" /> Nhắn Zalo
              </a>
            )}
            <Link href={signup} className="btn sm primary">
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
          <Avatar name={t.display_name} url={t.avatar_url} size={112} />
          <div className="text-xs font-semibold tracking-wide text-faint uppercase">{t.title || (t.is_head ? "Coach trưởng" : "Coach")}</div>
          <h1 className="text-[22px] font-extrabold">{t.display_name}</h1>
          {meta && <div className="text-[13.5px] text-muted">{meta}</div>}
          {t.tagline && <div className="mt-0.5 text-[14px] text-muted">{t.tagline}</div>}
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            {t.dupr != null && <span className="pill n">DUPR {Number(t.dupr).toFixed(2)}</span>}
            {(t.sports ?? []).map((s) => (
              <span key={s} className="pill n">{sportLabel(s)}</span>
            ))}
            {coach.accepting_students && <span className="pill good">Đang nhận học viên</span>}
          </div>
          {stats.length > 0 && (
            <div className="stats4">
              {stats.map(([v, l]) => (
                <div key={l} className="stat">
                  <div className="v">{statText(v)}</div>
                  <div className="l">{l}</div>
                </div>
              ))}
            </div>
          )}
          <a href={`${ACADEMY_URL}/gioi-thieu`} className="head-coach">
            <Avatar name={coach.display_name} url={coach.avatar_url} size={44} />
            <span className="min-w-0 flex-1 text-left">
              <span className="block text-xs text-faint">Thuộc trung tâm</span>
              <b className="block truncate">{coach.display_name}</b>
            </span>
          </a>
          <div className="btns grid gap-2">
            <Link href={signup} className="btn primary" style={{ height: 48 }}>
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
          <PublicTabs academy={ACADEMY_URL} />
          {children}
        </main>
      </div>
      <footer className="mx-auto flex max-w-[1200px] flex-col items-center gap-1 px-4 pb-28 text-center text-[13px] text-faint md:flex-row md:justify-between md:px-8 md:pb-8 md:text-left">
        <span>© {new Date().getFullYear()} {coach.display_name}{coach.tagline ? ` · ${coach.tagline}` : ""}</span>
        <span className="flex items-center gap-3">
          {coach.area && <span>{coach.area}</span>}
          <Link href="/dang-nhap" prefetch={false} className="underline underline-offset-2 hover:text-ink">
            Đăng nhập
          </Link>
        </span>
      </footer>
      <StickyCta zalo={zalo} />
    </div>
  );
}
