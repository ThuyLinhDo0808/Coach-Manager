"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useLocal } from "@/lib/use-local";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";

export type CoachCard = {
  slug: string;
  name: string;
  title: string;
  avatar: string | null;
  dupr: number | null;
  years: number;
  area: string | null;
  tagline: string | null;
  slots: number;
  canChat: boolean;
};

const NONE: string[] = [];

/** Danh sách giảng viên (mẫu Tutelo "Teachers"): tìm, sắp xếp, danh sách đã lưu (lưu trên máy này). */
export function CoachGrid({ coaches }: { coaches: CoachCard[] }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"ten" | "dupr" | "kinh-nghiem">("dupr");
  const [onlySaved, setOnlySaved] = useState(false);
  const [saved, setSaved] = useLocal("nz-hv-coach-da-luu", NONE);
  const toggle = (slug: string) => setSaved(saved.includes(slug) ? saved.filter((s) => s !== slug) : [...saved, slug]);
  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return coaches
      .filter((c) => !k || `${c.name} ${c.title} ${c.area ?? ""} ${c.tagline ?? ""}`.toLowerCase().includes(k))
      .filter((c) => !onlySaved || saved.includes(c.slug))
      .sort((a, b) => (sort === "ten" ? a.name.localeCompare(b.name, "vi") : sort === "dupr" ? (b.dupr ?? 0) - (a.dupr ?? 0) : b.years - a.years));
  }, [coaches, q, sort, onlySaved, saved]);

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <label className="flex h-[46px] min-w-0 basis-full items-center gap-2 rounded-full bg-[var(--color-soft)] px-4 sm:max-w-[360px] sm:flex-1 sm:basis-auto">
          <Icon name="users" size={16} className="text-faint" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm giảng viên…" aria-label="Tìm giảng viên" className="min-w-0 flex-1 bg-transparent outline-none" />
        </label>
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="input !h-[46px] !w-auto !rounded-full" aria-label="Sắp xếp">
          <option value="dupr">DUPR cao nhất</option>
          <option value="kinh-nghiem">Nhiều kinh nghiệm</option>
          <option value="ten">Tên A → Z</option>
        </select>
        <button type="button" className={`btn ${onlySaved ? "primary" : ""}`} onClick={() => setOnlySaved((v) => !v)} aria-pressed={onlySaved}>
          <Icon name="star" size={15} /> Đã lưu {saved.length ? saved.length : ""}
        </button>
      </div>
      {list.length === 0 && <p className="sub">{onlySaved ? "Bạn chưa lưu giảng viên nào. Bấm ☆ trên thẻ để lưu." : "Không có giảng viên nào khớp."}</p>}
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((c) => (
          <article key={c.slug} className="relative flex flex-col items-center rounded-[22px] bg-[var(--color-card)] p-5 text-center shadow-[var(--ring)]">
            <button
              type="button"
              onClick={() => toggle(c.slug)}
              className={`absolute top-3 right-3 inline-flex size-9 items-center justify-center rounded-full ${saved.includes(c.slug) ? "bg-navy text-white" : "text-faint hover:bg-[var(--color-soft)]"}`}
              aria-pressed={saved.includes(c.slug)}
              aria-label={saved.includes(c.slug) ? `Bỏ lưu ${c.name}` : `Lưu ${c.name}`}
            >
              <Icon name="star" size={16} />
            </button>
            <Avatar name={c.name} url={c.avatar} size={76} />
            <b className="mt-3 text-[16px] font-semibold">{c.name}</b>
            <span className="sub">{c.title}</span>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {c.dupr != null && <span className="pill n">DUPR {c.dupr}</span>}
              {c.years > 0 && <span className="pill n">{c.years} năm</span>}
              <span className={`pill ${c.slots ? "good" : "n"}`}>{c.slots ? `${c.slots} khung giờ rảnh` : "Hẹn qua tin nhắn"}</span>
            </div>
            {c.tagline && <p className="mt-3 line-clamp-2 text-[13.5px] text-muted">{c.tagline}</p>}
            <div className="mt-auto flex w-full gap-2 pt-4">
              <Link href={`/hoc-vien/giang-vien/${c.slug}`} className="btn flex-1">
                Hồ sơ
              </Link>
              <Link href={`/hoc-vien/giang-vien/${c.slug}#dat-lich`} className="btn primary flex-1">
                Đặt lịch
              </Link>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
