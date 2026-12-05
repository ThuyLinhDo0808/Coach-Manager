import Link from "next/link";
import { Icon } from "@/components/icon";
import { getCourses, getOpenClasses } from "@/lib/data";
import { formatVnd } from "@/lib/format";
import { packageLeft } from "@/lib/portal";
import { getMyReviews, getProgress } from "@/lib/student";
import { levelText } from "@/lib/teaching";
import { dmy, vnDate } from "@/lib/time";
import { portalContext } from "../../_ui/context";
import { BookingForm } from "../../_ui/booking";
import { hm } from "../../_ui/helpers";
import { ReviewForm } from "../../_ui/review-form";
import { ATT, PKG, Videos } from "../../_ui/parts";

export const metadata = { title: "Khoá học" };

const VIEWS = [
  ["cua-toi", "Khoá của tôi"],
  ["tim", "Tìm khoá học"],
  ["chung-nhan", "Chứng nhận"],
  ["video", "Video"],
] as const;

/** Khoá học (mẫu Tutelo "Courses"): khoá đã / đang học từng buổi, danh mục khoá để đăng ký, chứng nhận, video. */
export default async function StudentCourses({ searchParams }: { searchParams: Promise<{ xem?: string; q?: string; lop?: string; danhgia?: string }> }) {
  const sp = await searchParams;
  const { center } = await portalContext();
  if (!center) return null;
  const view = VIEWS.some(([k]) => k === sp.xem) ? sp.xem! : "cua-toi";
  const [progress, courses, open, reviews] = await Promise.all([getProgress(), getCourses(), getOpenClasses(), getMyReviews()]);
  const prog = progress.find((p) => p.coach_id === center.coach_id);
  const learning = center.packages.filter((p) => p.status === "dang-hoc");
  const done = center.packages.filter((p) => p.status === "tot-nghiep");
  const leftAll = learning.reduce((n, p) => n + (packageLeft(p) ?? 0), 0);
  const q = (sp.q ?? "").trim().toLowerCase();
  const list = courses.filter((c) => !q || `${c.title} ${c.summary ?? ""} ${c.audience ?? ""}`.toLowerCase().includes(q));

  return (
    <>
      <nav className="seg mb-5" aria-label="Khoá học">
        {VIEWS.map(([k, label]) => (
          <Link key={k} href={`/hoc-vien/khoa-hoc?xem=${k}`} className={view === k ? "on" : ""} aria-current={view === k ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>

      {view === "cua-toi" && (
        <>
          <section className="card !p-0 mb-6 !bg-card !shadow-[var(--ring)] !rounded-[20px]">
            <div className="kstrip !border-b-0">
              <a>
                <span className="l">Đang học</span>
                <b>{learning.length}</b>
                <span className="s">khoá / gói</span>
              </a>
              <a>
                <span className="l">Đã hoàn thành</span>
                <b>{done.length}</b>
                <span className="s">có chứng nhận</span>
              </a>
              <a>
                <span className="l">Giờ đã học</span>
                <b>{prog ? Math.round(prog.total_minutes / 60) : 0}</b>
                <span className="s">{prog ? `${prog.total_sessions} buổi có mặt` : "—"}</span>
              </a>
              <a>
                <span className="l">Buổi còn lại</span>
                <b>{leftAll}</b>
                <span className="s">trong các gói đang học</span>
              </a>
            </div>
          </section>
          {center.packages.length === 0 && <p className="sub">Bạn chưa có khoá nào. Xem mục “Tìm khoá học” để đăng ký nhé.</p>}
          <div className="grid gap-5 lg:grid-cols-2">
            {center.packages.map((p) => {
              const left = packageLeft(p);
              const pct = p.sessions_total ? Math.min(100, Math.round((p.used / p.sessions_total) * 100)) : 0;
              const st = PKG[p.status] ?? [p.status, "n"];
              const lessons = center.sessions.filter((s) => s.class_title === p.class_title).slice(-10);
              return (
                <article key={p.enrollment_id} className="rounded-[22px] bg-card p-5 shadow-[var(--ring)]">
                  <div className="flex items-start gap-3">
                    <span className="ricon">
                      <Icon name="book" size={18} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <b className="block truncate text-[16px] font-semibold">{p.class_title}</b>
                      <span className="sub">{p.sessions_total != null ? `Đã học ${p.used}/${p.sessions_total} buổi · còn ${left}` : `Trả theo buổi · đã học ${p.used}`}</span>
                    </div>
                    <span className={`pill ${st[1]}`}>{st[0]}</span>
                  </div>
                  {p.sessions_total != null && (
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-[var(--color-track)]" aria-hidden>
                      <div className="h-full rounded-full bg-navy" style={{ width: `${pct}%` }} />
                    </div>
                  )}
                  {/* Trình độ coach chấm + tổng kết khoá (05/12/2026). */}
                  {(levelText(p.level_start, p.level_end) || p.final_note || p.final_video_url) && (
                    <div className="mt-4 grid gap-2 rounded-[16px] bg-[var(--color-soft)] p-3 text-[13.5px]">
                      {levelText(p.level_start, p.level_end) && (
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-muted">Trình độ {p.level_end != null ? "đầu → cuối khoá" : "đầu khoá"}</span>
                          <b className="num font-semibold">{levelText(p.level_start, p.level_end)}</b>
                        </div>
                      )}
                      {p.final_note && <p className="whitespace-pre-line text-muted">“{p.final_note}”</p>}
                      {p.final_video_url && /^https?:\/\//.test(p.final_video_url) && (
                        <a href={p.final_video_url} target="_blank" rel="noopener noreferrer" className="btn sm w-fit">
                          <Icon name="play" size={14} /> Xem video tổng kết
                        </a>
                      )}
                    </div>
                  )}
                  {lessons.length > 0 && (
                    <ol className="mt-4 grid gap-1.5">
                      {lessons.map((s) => {
                        const att = s.status === "huy" ? (["Huỷ", "n"] as const) : s.attendance ? ATT[s.attendance] : null;
                        return (
                          <li key={s.id} className="flex items-center gap-3 text-[13.5px]">
                            <span className={`inline-flex size-7 flex-none items-center justify-center rounded-full text-[12px] font-semibold ${s.attendance === "co-mat" ? "bg-navy text-white" : "bg-[var(--color-soft)] text-muted"}`}>
                              {s.seq ?? "·"}
                            </span>
                            <span className="min-w-0 flex-1 truncate">Buổi {s.seq ?? ""} · {dmy(vnDate(s.starts_at))}</span>
                            {att ? <span className={`pill ${att[1]}`}>{att[0]}</span> : <span className="sub">Sắp tới</span>}
                          </li>
                        );
                      })}
                    </ol>
                  )}
                  {p.used > 0 && (
                    <details className="mt-4 rounded-[16px] bg-[var(--color-soft)] p-3" open={sp.danhgia === p.enrollment_id}>
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[14px] font-semibold">
                        <span>{reviews.has(p.enrollment_id) ? "Bạn đã đánh giá khoá này" : "Đánh giá khoá học"}</span>
                        <span className="btn sm">{reviews.has(p.enrollment_id) ? "Sửa" : "Đánh giá"}</span>
                      </summary>
                      <div className="mt-3">
                        <ReviewForm enrollmentId={p.enrollment_id} review={reviews.get(p.enrollment_id)} />
                      </div>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}

      {view === "tim" && (
        <>
          <form className="mb-5 flex flex-wrap gap-2" role="search">
            <input type="hidden" name="xem" value="tim" />
            <input name="q" defaultValue={sp.q ?? ""} className="input !h-[46px] !rounded-full !bg-[var(--color-soft)] !border-0 sm:max-w-[360px]" placeholder="Tìm khoá học…" aria-label="Tìm khoá học" />
            <button className="btn primary !h-[46px]">Tìm</button>
          </form>
          {list.length === 0 && <p className="sub">Không có khoá nào khớp.</p>}
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {list.map((c) => {
              const classes = open.filter((o) => o.course_id === c.id && (o.seats_left == null || o.seats_left > 0));
              return (
                <article key={c.id} className="flex flex-col gap-3 rounded-[22px] bg-card p-5 shadow-[var(--ring)]">
                  <div className="flex items-start gap-3">
                    <span className="ricon">
                      <Icon name="book" size={18} />
                    </span>
                    <div className="min-w-0">
                      <b className="block text-[16px] font-semibold">{c.title}</b>
                      <span className="sub">{[c.session_count ? `${c.session_count} buổi` : null, c.minutes_per_session ? `${c.minutes_per_session} phút/buổi` : null].filter(Boolean).join(" · ")}</span>
                    </div>
                  </div>
                  {c.summary && <p className="line-clamp-3 text-[13.5px] text-muted">{c.summary}</p>}
                  <div className="mt-auto flex items-center justify-between gap-2">
                    <b className="num text-[17px] font-semibold">{c.price_full ? formatVnd(c.price_full) : c.price_single ? `${formatVnd(c.price_single)}/buổi` : "Liên hệ"}</b>
                    <span className="sub">{classes.length ? `${classes.length} lớp đang tuyển` : "Đặt lịch riêng"}</span>
                  </div>
                  {classes.map((o) => (
                    <details key={o.id} className="rounded-[16px] bg-[var(--color-soft)] p-3" open={sp.lop === o.id}>
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[13.5px]">
                        <span className="min-w-0">
                          <b className="block truncate font-medium">{o.title}</b>
                          <span className="sub">{[o.schedule_text, o.seats_left != null ? `còn ${o.seats_left} chỗ` : null].filter(Boolean).join(" · ")}</span>
                        </span>
                        <span className="btn sm primary">Đặt chỗ</span>
                      </summary>
                      <div className="mt-3">
                        <BookingForm coachId={center.coach_id} classId={o.id} needPhone={false} submitLabel="Gửi đăng ký" />
                      </div>
                    </details>
                  ))}
                  {classes.length === 0 && (
                    <Link href="/hoc-vien/giang-vien" className="btn w-fit">
                      Chọn coach & đặt lịch
                    </Link>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}

      {view === "chung-nhan" && (
        <>
          {(prog?.certificates ?? []).length === 0 && <p className="sub">Chưa có chứng nhận. Hoàn thành một khoá, coach sẽ cấp chứng nhận cho bạn ở đây.</p>}
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {(prog?.certificates ?? []).map((c) => (
              <article key={c.enrollment_id} className="cert">
                <span className="kicker">Chứng nhận hoàn thành</span>
                <b className="mt-2 block text-[18px] font-semibold">{c.class_title}</b>
                <span className="mt-1 block text-[13px] opacity-75">
                  {[c.graduated_at ? dmy(vnDate(c.graduated_at), true) : null, c.sessions_total ? `${c.sessions_total} buổi` : null].filter(Boolean).join(" · ")}
                </span>
                <Link href={`/hoc-vien/khoa-hoc/chung-nhan/${c.enrollment_id}`} className="btn lime mt-4 w-fit">
                  <Icon name="file" size={15} /> Xem & tải về
                </Link>
              </article>
            ))}
          </div>
          {prog && <p className="sub mt-4">Tổng thời gian học: {hm(prog.total_minutes)}.</p>}
        </>
      )}

      {view === "video" && <Videos center={center} />}
    </>
  );
}
