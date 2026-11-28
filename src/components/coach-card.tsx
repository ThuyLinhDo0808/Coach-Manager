import Link from "next/link";
import { Avatar } from "@/components/avatar";
import { ageFromBirthYear } from "@/lib/format";
import type { TeamProfile } from "@/lib/types";

const GENDER = { nam: "Nam", nu: "Nữ", khac: null } as const;

/** Dòng phụ của một coach: giới tính · tuổi · khu vực. */
export function coachMeta(t: TeamProfile): string {
  const age = t.show_age ? ageFromBirthYear(t.birth_year) : null;
  return [t.gender ? GENDER[t.gender] : null, age ? `${age} tuổi` : null, t.area].filter(Boolean).join(" · ");
}

/** Thẻ coach trong danh sách Đội ngũ. */
export function CoachCard({ t }: { t: TeamProfile }) {
  const meta = coachMeta(t);
  return (
    <Link href={`/doi-ngu/${t.slug}`} className={`card coach-card ${t.is_head ? "head" : ""}`}>
      <Avatar name={t.display_name} url={t.avatar_url} size={84} />
      <div className="mt-2.5 text-xs font-semibold tracking-wide text-faint uppercase">{t.title || "Coach"}</div>
      <b className="mt-0.5 block text-[17px]">{t.display_name}</b>
      {meta && <div className="text-[13px] text-muted">{meta}</div>}
      {t.tagline && <p className="mt-2 line-clamp-2 text-[13px] text-muted">{t.tagline}</p>}
      <div className="mt-auto flex flex-wrap justify-center gap-1.5 pt-3">
        {t.dupr != null && <span className="pill n">DUPR {Number(t.dupr).toFixed(1)}</span>}
        <span className="pill lime">Xem hồ sơ</span>
      </div>
    </Link>
  );
}
