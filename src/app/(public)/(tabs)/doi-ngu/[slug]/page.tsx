import type { Metadata } from "next";
import Link from "next/link";
import { ACADEMY_URL } from "@/lib/env";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { coachMeta } from "@/components/coach-card";
import { ProfileSections } from "@/components/profile-sections";
import { RichText } from "@/components/rich-text";
import { getTeam, getTeamMember } from "@/lib/data";
import { statText } from "@/lib/format";

export const revalidate = 60;

export async function generateStaticParams() {
  return (await getTeam()).map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = await getTeamMember((await params).slug);
  return t ? { title: t.display_name, description: t.tagline ?? undefined } : { title: "Không tìm thấy coach" };
}

export default async function CoachPage({ params }: { params: Promise<{ slug: string }> }) {
  const t = await getTeamMember((await params).slug);
  if (!t) notFound();
  const meta = coachMeta(t);
  const stats = [
    [t.stat_hours, "giờ dạy"],
    [t.stat_students, "học viên"],
    [t.stat_courses, "khoá đã dạy"],
    [t.stat_years, "năm kinh nghiệm"],
  ].filter(([v]) => v);

  return (
    <div className="grid gap-4">
      <section className="card">
        <a href={`${ACADEMY_URL}/gioi-thieu`} className="text-[13px] font-semibold text-faint hover:text-ink">‹ Đội ngũ coach</a>
        <div className="mt-3 flex flex-col items-center gap-4 text-center md:flex-row md:items-start md:text-left">
          <Avatar name={t.display_name} url={t.avatar_url} size={120} />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold tracking-wide text-faint uppercase">{t.title || "Coach"}</div>
            <h2 className="text-[26px] leading-tight font-extrabold">{t.display_name}</h2>
            {meta && <div className="text-muted">{meta}</div>}
            {t.tagline && <p className="mt-1.5 text-[15px] text-muted">{t.tagline}</p>}
            {t.dupr != null && <span className="pill n mt-2.5">DUPR {Number(t.dupr).toFixed(1)}</span>}
          </div>
        </div>
        {stats.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
            {stats.map(([v, l]) => (
              <div key={l} className="stat">
                <div className="v">{statText(v)}</div>
                <div className="l">{l}</div>
              </div>
            ))}
          </div>
        )}
      </section>
      {t.bio && (
        <section className="card">
          <h2 className="h2">Giới thiệu</h2>
          <RichText text={t.bio} />
        </section>
      )}
      <ProfileSections data={t} labels={{ style: "Phong cách giảng dạy", strengths: "Điểm mạnh", experience: "Kinh nghiệm" }} />
      <section className="card flex flex-wrap items-center justify-between gap-3">
        <span className="text-[15px] font-semibold">Muốn học cùng {t.display_name}?</span>
        <Link href={`/dang-ky?coach=${t.slug}`} className="btn primary">Đăng ký học thử</Link>
      </section>
    </div>
  );
}
