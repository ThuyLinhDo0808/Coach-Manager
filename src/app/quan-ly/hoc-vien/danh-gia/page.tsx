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

  // Tổng hợp theo đúng đối tượng được chấm (04/12/2026, chủ sản phẩm: bỏ ô trung bình chung — không biết sân / khoá / coach nào).
  // Mỗi đánh giá gắn lớp; thiếu khoá / coach / sân thì lấy theo lớp.
  const ctx = reviews.map((r) => {
    const cls = classes.find((c) => c.id === r.class_id);
    return { r, course: r.course_id ?? cls?.course_id ?? null, coach: r.staff_user_id ?? cls?.main_coach_id ?? null, venue: r.venue_id ?? cls?.venue_id ?? null };
  });
  type Ctx = (typeof ctx)[number];
  const stat = (xs: (number | null)[]) => avg(xs);
  const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => Boolean(x)))];
  const group = (key: (c: Ctx) => string | null) => {
    const m = new Map<string, Ctx[]>();
    for (const c of ctx) m.set(key(c) ?? "", [...(m.get(key(c) ?? "") ?? []), c]);
    return [...m.entries()].map(([k, xs]) => ({ k, xs }));
  };
  const sortBy = <T extends { main: { avg: number; n: number } | null }>(list: T[]) => list.sort((a, b) => (b.main?.avg ?? -1) - (a.main?.avg ?? -1) || (b.main?.n ?? 0) - (a.main?.n ?? 0));
  const coachKeys = uniq([...ctx.map((c) => c.coach), ...sessionStars.map((x) => x.staff_user_id)]);
  const byCoach = sortBy(
    coachKeys.map((k) => {
      const xs = ctx.filter((c) => c.coach === k);
      const after = sessionStars.filter((x) => x.staff_user_id === k);
      return {
        k,
        name: nameOf(k),
        main: stat(xs.map((c) => c.r.coach_stars)),
        after: after.length ? { avg: after.reduce((a, b) => a + b.stars, 0) / after.length, n: after.length } : null,
        sub: uniq(xs.map((c) => c.course)).map(courseTitle).join(", "),
      };
    }),
  );
  const byCourse = sortBy(group((c) => c.course).map(({ k, xs }) => ({ k, name: courseTitle(k || null), main: stat(xs.map((c) => c.r.course_stars)), sub: uniq(xs.map((c) => c.coach)).map(nameOf).join(", ") })));
  const byVenue = sortBy(group((c) => c.venue).map(({ k, xs }) => ({ k, name: venueName(k || null), main: stat(xs.map((c) => c.r.venue_stars)), sub: `${uniq(xs.map((c) => c.r.class_id)).length} lớp` })));
  const byClass = group((c) => c.r.class_id)
    .map(({ k, xs }) => ({
      k,
      title: classTitle(k || null),
      course: courseTitle(xs[0].course),
      coach: nameOf(xs[0].coach),
      venue: venueName(xs[0].venue),
      v: stat(xs.map((c) => c.r.venue_stars)),
      c: stat(xs.map((c) => c.r.coach_stars)),
      k2: stat(xs.map((c) => c.r.course_stars)),
      n: xs.length,
      fb: xs.filter((c) => c.r.feedback).length,
    }))
    .sort((a, b) => a.title.localeCompare(b.title, "vi"));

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
          {reviews.length === 0 && sessionStars.length === 0 && (
            <div className="card text-muted">Chưa có học viên nào đánh giá. Học viên đánh giá ở khu học viên (Khoá học › Khoá của tôi) sau khi học ít nhất một buổi.</div>
          )}
          {(reviews.length > 0 || sessionStars.length > 0) && (
            <div className="grid items-start gap-4 lg:grid-cols-3">
              {(
                [
                  ["Theo coach", "Điểm coach (học viên chấm cuối khoá) · sau buổi", byCoach, "Chưa có lượt chấm coach."],
                  ["Theo khoá học", "Điểm khoá học · coach dạy", byCourse, "Chưa có lượt chấm khoá học."],
                  ["Theo sân", "Điểm chất lượng sân · số lớp", byVenue, "Chưa có lượt chấm sân."],
                ] as const
              ).map(([title, hint, list, empty]) => (
                <section key={title} className="card min-w-0">
                  <h2 className="h2">
                    <span>
                      {title}
                      <span className="sub mt-0.5 block font-normal">{hint}</span>
                    </span>
                  </h2>
                  {list.map((g, i) => (
                    <div key={g.k} className={`py-2.5 ${i ? "divide-row" : ""}`}>
                      <div className="flex items-center justify-between gap-3">
                        <b className="min-w-0 truncate">{g.name}</b>
                        <span className="flex-none text-[13.5px]">{score(g.main)}</span>
                      </div>
                      <div className="flex flex-wrap justify-between gap-x-3 text-[13px] text-faint">
                        <span className="min-w-0 truncate">{g.sub || "—"}</span>
                        {"after" in g && g.after && <span className="flex-none">sau buổi {fmt(g.after.avg)} ★ ({g.after.n})</span>}
                      </div>
                    </div>
                  ))}
                  {list.length === 0 && <p className="text-muted">{empty}</p>}
                </section>
              ))}
            </div>
          )}
          {byClass.length > 0 && (
            <section className="card mt-4">
              <h2 className="h2">
                <span>
                  Theo lớp
                  <span className="sub mt-0.5 block font-normal">Mỗi lớp: khoá học, coach dạy chính, sân — để biết điểm thấp nằm ở đâu</span>
                </span>
              </h2>
              <div className="hide-m overflow-x-auto">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Lớp</th>
                      <th>Khoá học</th>
                      <th>Coach</th>
                      <th>Sân</th>
                      <th className="text-right!">Sân</th>
                      <th className="text-right!">Coach</th>
                      <th className="text-right!">Khoá học</th>
                      <th className="text-right!">Lượt</th>
                      <th className="text-right!">Góp ý</th>
                    </tr>
                  </thead>
                  <tbody>
                    {byClass.map((x) => (
                      <tr key={x.k}>
                        <td className="font-semibold whitespace-nowrap">{x.k ? <Link href={`${Z}/khoa-hoc/${x.k}`}>{x.title}</Link> : x.title}</td>
                        <td className="text-muted">{x.course}</td>
                        <td className="text-muted">{x.coach}</td>
                        <td className="text-muted">{x.venue}</td>
                        <td className="num text-right">{x.v ? fmt(x.v.avg) : <span className="text-faint">—</span>}</td>
                        <td className="num text-right">{x.c ? fmt(x.c.avg) : <span className="text-faint">—</span>}</td>
                        <td className="num text-right">{x.k2 ? fmt(x.k2.avg) : <span className="text-faint">—</span>}</td>
                        <td className="num text-right">{x.n}</td>
                        <td className="num text-right">{x.fb || <span className="text-faint">—</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="only-m">
                {byClass.map((x, i) => (
                  <div key={x.k} className={`py-2.5 ${i ? "divide-row" : ""}`}>
                    <b className="block truncate">{x.title}</b>
                    <div className="truncate text-[13px] text-faint">{[x.course, x.coach, x.venue].join(" · ")}</div>
                    <div className="mt-1 flex flex-wrap gap-x-4 text-[13.5px]">
                      <span>Sân <b className="num">{x.v ? fmt(x.v.avg) : "—"}</b></span>
                      <span>Coach <b className="num">{x.c ? fmt(x.c.avg) : "—"}</b></span>
                      <span>Khoá <b className="num">{x.k2 ? fmt(x.k2.avg) : "—"}</b></span>
                      <span className="text-faint">{x.n} lượt</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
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
