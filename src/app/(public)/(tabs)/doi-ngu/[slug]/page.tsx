import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfileSections } from "@/components/profile-sections";
import { PublicShell } from "@/components/public-shell";
import { RichText } from "@/components/rich-text";
import { getCoach, getTeam, getTeamMember } from "@/lib/data";

export const revalidate = 60;

export async function generateStaticParams() {
  return (await getTeam()).map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = await getTeamMember((await params).slug);
  return t ? { title: t.display_name, description: t.tagline ?? undefined } : { title: "Không tìm thấy coach" };
}

/** Hồ sơ một coach: thẻ bên trái là hồ sơ của coach (ảnh, số liệu), bên phải là giới thiệu, phong cách, kinh nghiệm. */
export default async function CoachPage({ params }: { params: Promise<{ slug: string }> }) {
  const [coach, t] = await Promise.all([getCoach(), getTeamMember((await params).slug)]);
  if (!coach || !t) notFound();

  return (
    <PublicShell coach={coach} profile={t}>
      <div className="grid gap-4">
        <section className="card">
          <h2 className="h2">Giới thiệu</h2>
          {t.bio ? <RichText text={t.bio} /> : <p className="text-muted">{t.display_name} chưa viết phần giới thiệu.</p>}
        </section>
        <ProfileSections data={t} labels={{ style: "Phong cách giảng dạy", strengths: "Điểm mạnh", experience: "Kinh nghiệm" }} />
        <section className="card flex flex-wrap items-center justify-between gap-3">
          <span className="text-[15px] font-semibold">Muốn học cùng {t.display_name}?</span>
          <Link href={`/dang-ky?coach=${t.slug}`} className="btn primary">Đăng ký học thử</Link>
        </section>
      </div>
    </PublicShell>
  );
}
