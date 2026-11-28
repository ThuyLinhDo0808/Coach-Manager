import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { coachMeta } from "@/components/coach-card";
import { contactLinks } from "@/components/contact-links";
import { Icon } from "@/components/icon";
import { ProfileSections } from "@/components/profile-sections";
import { RichText } from "@/components/rich-text";
import { getCoach, getTeam } from "@/lib/data";
import { statText } from "@/lib/format";

export const revalidate = 60;

export default async function GioiThieuPage() {
  const [coach, team] = await Promise.all([getCoach(), getTeam()]);
  if (!coach) notFound();
  const head = team.find((t) => t.is_head) ?? null;
  const others = team.filter((t) => !t.is_head);
  const links = contactLinks(coach.contacts);
  const phoneHidden = coach.contacts.phone && !coach.contacts.show_phone;

  return (
    <div className="grid gap-4">
      {coach.bio && (
        <section className="card">
          <h2 className="h2">Về {coach.display_name}</h2>
          <RichText text={coach.bio} />
        </section>
      )}

      {head && (
        <section className="card">
          <h2 className="h2">
            {head.title || "Coach trưởng"}
            <Link href="/doi-ngu" className="btn sm ghost">Cả đội ngũ{others.length ? ` (${team.length})` : ""}</Link>
          </h2>
          <div className="flex flex-col items-center gap-4 text-center md:flex-row md:items-start md:text-left">
            <Avatar name={head.display_name} url={head.avatar_url} size={104} />
            <div className="min-w-0 flex-1">
              <b className="block text-xl">{head.display_name}</b>
              {coachMeta(head) && <div className="text-[13px] text-muted">{coachMeta(head)}</div>}
              {head.tagline && <p className="mt-1.5 text-[15px] text-muted">{head.tagline}</p>}
              <div className="mt-2.5 flex flex-wrap justify-center gap-1.5 md:justify-start">
                {head.dupr != null && <span className="pill n">DUPR {Number(head.dupr).toFixed(1)}</span>}
                {[[head.stat_hours, "giờ dạy"], [head.stat_students, "học viên"], [head.stat_years, "năm kinh nghiệm"]]
                  .filter(([v]) => v)
                  .map(([v, l]) => <span key={l} className="pill n">{statText(v)} {l}</span>)}
              </div>
              <Link href={`/doi-ngu/${head.slug}`} className="btn sm navy mt-3">Xem hồ sơ {head.display_name}</Link>
            </div>
          </div>
        </section>
      )}

      {(coach.gallery?.length ?? 0) > 0 && (
        <section className="card">
          <h2 className="h2">Hình ảnh</h2>
          <div className="gallery">
            {coach.gallery!.map((g, i) => (
              <a key={g.url} href={g.url} target="_blank" rel="noopener noreferrer" className={i === 0 && coach.gallery!.length % 2 === 1 ? "wide" : ""}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={g.url} alt={g.caption || `Ảnh ${i + 1}`} loading="lazy" />
                {g.caption && <span>{g.caption}</span>}
              </a>
            ))}
          </div>
        </section>
      )}

      <ProfileSections data={coach} labels={{ style: "Phương pháp đào tạo", strengths: "Điểm mạnh", experience: "Hành trình phát triển" }} />

      {(links.length > 0 || phoneHidden) && (
        <section className="card">
          <h2 className="h2">Liên hệ</h2>
          <div className="flex flex-wrap gap-2">
            {links.map((l) => (
              <a key={l.key} href={l.href} target="_blank" rel="noopener noreferrer" className="chip">
                {l.key === "phone" && <Icon name="phone" size={16} />}
                {l.label}
              </a>
            ))}
            {phoneHidden && (
              <span className="chip" style={{ cursor: "default" }}>
                <Icon name="phone" size={16} /> Hiện số khi đăng ký
              </span>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
