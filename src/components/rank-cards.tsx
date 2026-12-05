import type { CoachRank, CourseRank, FavRank } from "@/lib/rankings";

/** Sao 1–5 (làm tròn nửa sao xuống), kèm số trung bình cho trình đọc màn hình. */
export function Stars({ avg }: { avg: number }) {
  const full = Math.round(avg);
  return (
    <span className="stars-ro" aria-label={`${avg.toFixed(1)} sao`} title={`${avg.toFixed(1)} sao`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={n <= full ? "on" : ""} aria-hidden>
          ★
        </span>
      ))}
    </span>
  );
}

function Col({ title, rows }: { title: string; empty?: string; rows: { key: string; name: string; right: React.ReactNode }[] }) {
  return (
    <div className="rankcol">
      <b className="mb-2.5 block text-[14px] font-semibold text-muted">{title}</b>
      {rows.length === 0 ? (
        <p className="text-faint">—</p>
      ) : (
        <ol className="grid gap-2">
          {rows.map((r, i) => (
            <li key={r.key} className="flex items-center gap-2.5">
              <span className="rankno">{i + 1}</span>
              <span className="min-w-0 flex-1 truncate font-medium">{r.name}</span>
              <span className="num flex-none text-[13.5px] font-semibold">{r.right}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** 3 cột xếp hạng: Dạy nhiều nhất · Khoá dạy nhiều nhất · HLV được yêu thích nhất. */
export function RankCards({ coaches, courses, favorites, limit }: { coaches: CoachRank[]; courses: CourseRank[]; favorites: FavRank[]; limit?: number }) {
  const cut = <T,>(a: T[]) => (limit ? a.slice(0, limit) : a);
  return (
    <div className="rankgrid">
      <Col
        title="Dạy nhiều nhất"
        empty="Chưa có buổi dạy trong tháng."
        rows={cut(coaches.filter((c) => c.sessions > 0)).map((c) => ({ key: c.id, name: c.name, right: `${c.classes} khoá · ${c.sessions} buổi` }))}
      />
      <Col title="Khoá dạy nhiều nhất" empty="Chưa có lớp nào dạy trong tháng." rows={cut(courses).map((c) => ({ key: c.name, name: c.name, right: `${c.classes} lớp` }))} />
      <Col
        title="HLV được yêu thích nhất"
        empty="Chưa có học viên chấm sao coach (học viên chấm khi đánh giá khoá ở mục Khoá học)."
        rows={cut(favorites).map((f) => ({
          key: f.id,
          name: f.name,
          right: (
            <span className="flex items-center gap-1.5">
              <Stars avg={f.avg} /> <span className="sub">{f.n} lượt</span>
            </span>
          ),
        }))}
      />
    </div>
  );
}
