import Link from "next/link";
import { publishStudentReview } from "@/app/quan-ly/noi-dung/actions";
import { PageHead } from "@/components/admin-shell";
import { ReviewTab } from "@/components/content/content-view";
import { Stars } from "@/components/rank-cards";
import { requireOwner } from "@/lib/owner";
import { getAdminReviews, getCourseOptions } from "@/lib/settings-data";
import { serverClient } from "@/lib/supabase/server";
import { peopleOf, teachingFor } from "@/lib/teaching-data";
import { dmy, vnDate } from "@/lib/time";

export const metadata = { title: "Đánh giá" };

type StudentReview = {
  id: string;
  student_id: string;
  class_id: string | null;
  course_id: string | null;
  venue_id: string | null;
  staff_user_id: string | null;
  venue_stars: number | null;
  coach_stars: number | null;
  course_stars: number | null;
  comment: string | null;
  feedback: string | null;
  review_id: string | null;
  updated_at: string;
};

const VIEWS = [
  ["tong-hop", "Tổng hợp"],
  ["danh-gia", "Đánh giá của học viên"],
  ["gop-y", "Góp ý"],
  ["cong-khai", "Trên trang công khai"],
] as const;

const avg = (xs: (number | null)[]) => {
  const v = xs.filter((x): x is number => typeof x === "number");
  return v.length ? { avg: v.reduce((a, b) => a + b, 0) / v.length, n: v.length } : null;
};
const fmt = (n: number) => n.toFixed(1).replace(".", ",");

/**
 * Đánh giá (chủ sản phẩm, 03/12/2026): học viên tự đánh giá ở khu học viên (sân, coach, khoá học + nhận xét + góp ý);
 * trung tâm chỉ xem và tổng hợp — không tự thêm đánh giá. Nhận xét hay thì bấm "Đăng lên trang công khai".
 */
export default async function DanhGiaPage({ searchParams }: { searchParams: Promise<{ xem?: string }> }) {
  const sp = await searchParams;
  const view = VIEWS.some(([k]) => k === sp.xem) ? sp.xem! : "tong-hop";
  const session = await requireOwner();
  const db = await serverClient();
  const t = await teachingFor(session);
  const [srRes, crRes, students, classes, courses, venues, members, publicReviews, courseOptions] = await Promise.all([
    db.from("student_reviews").select("*").eq("coach_id", session.coach.id).order("updated_at", { ascending: false }),
    db.from("coach_ratings").select("staff_user_id, stars").eq("coach_id", session.coach.id),
    t.students(),
    t.classes(),
    t.courses(),
    t.venues(),
    t.members(),
    getAdminReviews(session.coach.id),
    getCourseOptions(session.coach.id),
  ]);
  // Chưa chạy migration 20261224000000 / 20261214000000 thì coi như chưa có đánh giá.
  const reviews = (srRes.error ? [] : srRes.data) as StudentReview[];
  const sessionStars = (crRes.error ? [] : crRes.data) as { staff_user_id: string | null; stars: number }[];
  const people = peopleOf(members);
  const nameOf = (id: string | null) => people.find((p) => p.id === id)?.name ?? "—";
  const studentName = (id: string) => students.find((s) => s.id === id)?.full_name ?? "Học viên";
  const classTitle = (id: string | null) => classes.find((c) => c.id === id)?.title ?? "—";
  const courseTitle = (id: string | null) => courses.find((c) => c.id === id)?.title ?? "Chưa gắn khoá";
  const venueName = (id: string | null) => venues.find((v) => v.id === id)?.name ?? "Chưa ghi sân";
  const feedback = reviews.filter((r) => r.feedback);

  const tiles = [
    { label: "Chất lượng sân", s: avg(reviews.map((r) => r.venue_stars)) },
    { label: "Coach", s: avg(reviews.map((r) => r.coach_stars)) },
    { label: "Khoá học", s: avg(reviews.map((r) => r.course_stars)) },
  ];
  /** Bảng trung bình theo nhóm (coach / khoá / sân). */
  const groupBy = (key: (r: StudentReview) => string | null, pick: (r: StudentReview) => number | null) => {
    const m = new Map<string, number[]>();
    for (const r of reviews) {
      const v = pick(r);
      if (v == null) continue;
      const k = key(r) ?? "";
      m.set(k, [...(m.get(k) ?? []), v]);
    }
    return [...m.entries()].map(([k, xs]) => ({ k, avg: xs.reduce((a, b) => a + b, 0) / xs.length, n: xs.length })).sort((a, b) => b.avg - a.avg || b.n - a.n);
  };
  const byCoach = groupBy((r) => r.staff_user_id, (r) => r.coach_stars).map((g) => {
    const after = sessionStars.filter((x) => x.staff_user_id === (g.k || null));
    return { ...g, name: nameOf(g.k || null), after: after.length ? { avg: after.reduce((a, b) => a + b.stars, 0) / after.length, n: after.length } : null };
  });
  const byCourse = groupBy((r) => r.course_id, (r) => r.course_stars).map((g) => ({ ...g, name: courseTitle(g.k || null) }));
  const byVenue = groupBy((r) => r.venue_id, (r) => r.venue_stars).map((g) => ({ ...g, name: venueName(g.k || null) }));

  const Z = session.base;
  const tab = (k: string) => `${Z}/hoc-vien/danh-gia${k === "tong-hop" ? "" : `?xem=${k}`}`;
  const score = (s: { avg: number; n: number } | null) =>
    s ? (
      <span className="inline-flex items-center gap-1.5">
        <Stars avg={s.avg} /> <b className="num">{fmt(s.avg)}</b> <span className="text-[13px] text-faint">({s.n})</span>
      </span>
    ) : (
      <span className="text-faint">—</span>
    );

  return (
    <>
      <PageHead icon="star" color="violet" title="Đánh giá" sub={`${reviews.length} đánh giá của học viên · ${feedback.length} góp ý · học viên tự đánh giá ở khu học viên`} />

      <nav className="seg mb-4 max-w-full overflow-x-auto" aria-label="Đánh giá">
        {VIEWS.map(([k, label]) => (
          <Link key={k} href={tab(k)} className={view === k ? "on" : ""} aria-current={view === k ? "page" : undefined}>
            {label}
            {k === "gop-y" && feedback.length > 0 && <span className="num opacity-70"> {feedback.length}</span>}
          </Link>
        ))}
      </nav>

      {view === "tong-hop" && (
        <>
          <div className="kpis">
            {tiles.map((x) => (
              <div key={x.label} className="card kpi">
                <div className="l">{x.label}</div>
                <div className="v">{x.s ? fmt(x.s.avg) : "—"}</div>
                <div className="s">{x.s ? `${x.s.n} lượt chấm` : "chưa có lượt chấm"}</div>
              </div>
            ))}
            <Link href={tab("gop-y")} className="card kpi">
              <div className="l">Góp ý</div>
              <div className="v">{feedback.length}</div>
              <div className="s">từ học viên</div>
            </Link>
          </div>
          {reviews.length === 0 && (
            <div className="card text-muted">Chưa có học viên nào đánh giá. Học viên đánh giá ở khu học viên (Khoá học › Khoá của tôi) sau khi học ít nhất một buổi.</div>
          )}
          {reviews.length > 0 && (
            <div className="grid items-start gap-4 lg:grid-cols-3">
              <section className="card min-w-0">
                <h2 className="h2">Theo coach</h2>
                {byCoach.map((g, i) => (
                  <div key={g.k} className={`py-2.5 ${i ? "divide-row" : ""}`}>
                    <b className="block truncate">{g.name}</b>
                    <div className="flex flex-wrap items-center justify-between gap-x-3 text-[13.5px]">
                      {score(g)}
                      {g.after && <span className="text-faint">sau buổi {fmt(g.after.avg)} ★ ({g.after.n})</span>}
                    </div>
                  </div>
                ))}
                {byCoach.length === 0 && <p className="text-muted">Chưa có lượt chấm coach.</p>}
              </section>
              <section className="card min-w-0">
                <h2 className="h2">Theo khoá học</h2>
                {byCourse.map((g, i) => (
                  <div key={g.k} className={`py-2.5 ${i ? "divide-row" : ""}`}>
                    <b className="block truncate">{g.name}</b>
                    <div className="text-[13.5px]">{score(g)}</div>
                  </div>
                ))}
                {byCourse.length === 0 && <p className="text-muted">Chưa có lượt chấm khoá học.</p>}
              </section>
              <section className="card min-w-0">
                <h2 className="h2">Theo sân</h2>
                {byVenue.map((g, i) => (
                  <div key={g.k} className={`py-2.5 ${i ? "divide-row" : ""}`}>
                    <b className="block truncate">{g.name}</b>
                    <div className="text-[13.5px]">{score(g)}</div>
                  </div>
                ))}
                {byVenue.length === 0 && <p className="text-muted">Chưa có lượt chấm sân.</p>}
              </section>
            </div>
          )}
        </>
      )}

      {view === "danh-gia" && (
        <section className="card">
          {reviews.length === 0 && <p className="text-muted">Chưa có học viên nào đánh giá.</p>}
          {reviews.map((r, i) => (
            <article key={r.id} className={`py-3.5 ${i ? "divide-row" : ""}`}>
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <Link href={`${Z}/hoc-vien/${r.student_id}`} className="font-semibold">{studentName(r.student_id)}</Link>
                <span className="text-[13px] text-faint">{classTitle(r.class_id)} · {nameOf(r.staff_user_id)}</span>
                {r.review_id && <span className="pill good">Đang hiện công khai</span>}
                <span className="num ml-auto text-[13px] text-faint">{dmy(vnDate(r.updated_at))}</span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1 text-[13.5px]">
                <span>Sân {score(r.venue_stars ? { avg: r.venue_stars, n: 1 } : null)}</span>
                <span>Coach {score(r.coach_stars ? { avg: r.coach_stars, n: 1 } : null)}</span>
                <span>Khoá học {score(r.course_stars ? { avg: r.course_stars, n: 1 } : null)}</span>
              </div>
              {r.comment && <p className="mt-1.5 whitespace-pre-line">{r.comment}</p>}
              {r.feedback && <p className="mt-1.5 rounded-[12px] bg-[var(--color-soft)] px-3 py-2 text-[13.5px] text-muted"><b className="text-ink">Góp ý:</b> {r.feedback}</p>}
              {r.comment && (
                <form action={publishStudentReview} className="mt-2">
                  <input type="hidden" name="id" value={r.id} />
                  <button className="btn sm ghost">{r.review_id ? "Gỡ khỏi trang công khai" : "Đăng lên trang công khai"}</button>
                </form>
              )}
            </article>
          ))}
        </section>
      )}

      {view === "gop-y" && (
        <section className="card">
          {feedback.length === 0 && <p className="text-muted">Chưa có góp ý nào.</p>}
          {feedback.map((r, i) => (
            <article key={r.id} className={`py-3 ${i ? "divide-row" : ""}`}>
              <div className="flex flex-wrap items-baseline gap-x-2">
                <Link href={`${Z}/hoc-vien/${r.student_id}`} className="font-semibold">{studentName(r.student_id)}</Link>
                <span className="text-[13px] text-faint">{classTitle(r.class_id)} · {venueName(r.venue_id)}</span>
                <span className="num ml-auto text-[13px] text-faint">{dmy(vnDate(r.updated_at))}</span>
              </div>
              <p className="mt-1 whitespace-pre-line">{r.feedback}</p>
            </article>
          ))}
        </section>
      )}

      {view === "cong-khai" && <ReviewTab data={{ groups: [], videos: [], posts: [], reviews: publicReviews, courses: courseOptions }} noForm />}
    </>
  );
}
