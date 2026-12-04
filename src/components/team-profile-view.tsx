import { Avatar } from "@/components/avatar";
import { coachMeta } from "@/components/coach-card";
import { ProfileSections } from "@/components/profile-sections";
import { RichText } from "@/components/rich-text";
import { statText } from "@/lib/format";
import { sportLabel } from "@/lib/sports";
import type { TeamProfile } from "@/lib/types";

/** Hồ sơ công khai của một coach, chỉ để xem (khu Quản lý — coach tự sửa ở khu Coach). */
export function TeamProfileView({ t }: { t: TeamProfile }) {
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
        <div className="flex flex-col items-center gap-4 text-center md:flex-row md:items-start md:text-left">
          <Avatar name={t.display_name} url={t.avatar_url} size={96} />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold tracking-wide text-faint uppercase">{t.title || "Coach"}</div>
            <h2 className="text-[24px] leading-tight font-semibold">{t.display_name}</h2>
            {meta && <div className="text-muted">{meta}</div>}
            {t.tagline && <p className="mt-1.5 text-[15px] text-muted">{t.tagline}</p>}
            <div className="mt-2 flex flex-wrap justify-center gap-1.5 md:justify-start">
              {t.is_head && <span className="pill lime">Coach trưởng</span>}
              {!t.is_public && <span className="pill n">Đang ẩn</span>}
              {t.dupr != null && <span className="pill n">DUPR {Number(t.dupr).toFixed(2)}</span>}
              {(t.sports ?? []).map((s) => (
                <span key={s} className="pill n">{sportLabel(s)}</span>
              ))}
            </div>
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
    </div>
  );
}
