import Link from "next/link";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { TickRing } from "@/components/tick-ring";
import { getFreeSlots, getTeam, getVenues } from "@/lib/data";
import { coachLabel, packageLeft } from "@/lib/portal";
import { getProgress } from "@/lib/student";
import { addDays, dayLabel, dmy, nowMs, vnDate, vnTime } from "@/lib/time";
import { startChat } from "../actions";
import { portalContext } from "../_ui/context";
import { hhmm, hm, MONTHS, nextFreeDays, slotsOf, streakWeeks, weekdayOf } from "../_ui/helpers";
import { PKG } from "../_ui/parts";

export const metadata = { title: "Tổng quan" };

/**
 * Tổng quan khu học viên (mẫu Tutelo "Dashboard"): chọn coach (xem hồ sơ, đặt lịch, nhắn tin), lịch rảnh gần nhất của
 * coach dạng thẻ ngày, cột phải: gói của tôi, vòng tiến độ, chuỗi tuần học, buổi tới.
 */
export default async function StudentHome({ searchParams }: { searchParams: Promise<{ gv?: string; "da-gan"?: string; tab?: string }> }) {
  const sp = await searchParams;
  // đường dẫn cũ (bản một trang có tab) → trang mới
  const OLD: Record<string, string> = { lich: "/hoc-vien/lich", goi: "/hoc-vien/khoa-hoc", "nhan-xet": "/hoc-vien/tien-trinh", "ky-nang": "/hoc-vien/tien-trinh", video: "/hoc-vien/khoa-hoc?xem=video" };
  if (sp.tab && OLD[sp.tab]) redirect(OLD[sp.tab]);
  const { center } = await portalContext();
  if (!center) return null;
  const [team, slots, venues, progress] = await Promise.all([getTeam(), getFreeSlots(), getVenues(), getProgress()]);
  const today = vnDate();
  const now = nowMs();
  const coach = team.find((t) => t.slug === sp.gv) ?? team[0] ?? null;
  const free = nextFreeDays(slotsOf(slots, coach?.user_id), today, 3);
  const venueName = (id: string | null) => venues.find((v) => v.id === id)?.name;
  const prog = progress.find((p) => p.coach_id === center.coach_id);
  const active = center.packages.find((p) => p.status === "dang-hoc");
  const mine = center.packages.filter((p) => p.status !== "nghi");
  const total = active?.sessions_total ?? null;
  const used = active ? active.used : 0;
  const pct = total ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const streak = prog ? streakWeeks(prog.weeks, today) : 0;
  const thisWeek = prog?.weeks.find((w) => w.week === addDays(today, -(weekdayOf(today) - 1)));
  const next = center.sessions.find((s) => new Date(s.starts_at).getTime() > now && s.status !== "huy" && s.attendance !== "bao-nghi");

  return (
    <>
      {sp["da-gan"] && (
        <div className="mb-5 rounded-[14px] bg-goodbg px-4 py-3 text-[13px] font-medium text-good" role="status">
          Đã gắn tài khoản với hồ sơ học viên của bạn.
        </div>
      )}
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid min-w-0 gap-9">
          <section>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="h2 !mb-0">Chọn coach</h2>
              <Link href="/hoc-vien/giang-vien" className="btn">
                Tất cả giảng viên <Icon name="chevron" size={14} className="rotate-90" />
              </Link>
            </div>
            {team.length === 0 && <p className="sub px-4 py-3">Trung tâm chưa đăng hồ sơ coach.</p>}
            {team.slice(0, 5).map((t) => (
              <div key={t.id} className={`trow grid-cols-[48px_minmax(0,1fr)_auto] md:grid-cols-[48px_minmax(0,1.2fr)_minmax(0,1fr)_90px_36px] ${t.id === coach?.id ? "on" : ""}`}>
                <Link href={`/hoc-vien?gv=${t.slug}`} scroll={false} aria-label={`Chọn ${t.display_name}`}>
                  <Avatar name={t.display_name} url={t.avatar_url} size={44} />
                </Link>
                <Link href={`/hoc-vien?gv=${t.slug}`} scroll={false} className="min-w-0">
                  <b className="block truncate">{t.display_name}</b>
                  <span className="sub block truncate">{t.title ?? "Coach"}</span>
                </Link>
                <span className="hide-m truncate text-[13.5px] text-muted">{t.stat_years ? `${t.stat_years} năm kinh nghiệm` : t.area || "—"}</span>
                <span className="hide-m" />
                <details className="kmenu">
                  <summary className="kebab" aria-label={`Tuỳ chọn cho ${t.display_name}`}>
                    <Icon name="more" size={18} />
                  </summary>
                  <div>
                    <Link href={`/hoc-vien/giang-vien/${t.slug}`}>
                      <Icon name="users" size={16} /> Xem hồ sơ
                    </Link>
                    <Link href={`/hoc-vien/giang-vien/${t.slug}#dat-lich`}>
                      <Icon name="cal" size={16} /> Đặt lịch
                    </Link>
                    {t.user_id && (
                      <form action={startChat}>
                        <input type="hidden" name="coach_id" value={center.coach_id} />
                        <input type="hidden" name="staff" value={t.user_id} />
                        <button>
                          <Icon name="chat" size={16} /> Nhắn tin
                        </button>
                      </form>
                    )}
                  </div>
                </details>
              </div>
            ))}
          </section>

          {coach && (
            <section>
              <div className="mb-4 flex items-center justify-between gap-3">
                <h2 className="h2 !mb-0">Lịch rảnh</h2>
                <div className="flex items-center gap-3">
                  <span className="hide-m text-[14px] text-muted">{dmy(today, true)}</span>
                  <Link href={`/hoc-vien/giang-vien/${coach.slug}#dat-lich`} className="btn primary">
                    {coach.display_name} <Icon name="chevron" size={14} className="rotate-90" />
                  </Link>
                </div>
              </div>
              <div className="grid gap-5 md:grid-cols-[230px_minmax(0,1fr)]">
                <div className="flex flex-col items-center rounded-[22px] bg-[var(--color-soft)] p-5 text-center">
                  <Avatar name={coach.display_name} url={coach.avatar_url} size={72} />
                  <b className="mt-3 font-semibold">{coach.display_name}</b>
                  <span className="sub mt-1">{[coach.stat_years ? `${coach.stat_years} năm kinh nghiệm` : null].filter(Boolean).join(" · ") || coach.title || "Coach"}</span>
                  {coach.tagline && <span className="sub mt-1 line-clamp-2">{coach.tagline}</span>}
                  <Link href={`/hoc-vien/giang-vien/${coach.slug}#dat-lich`} className="btn primary mt-4">
                    Đặt lịch
                  </Link>
                  <Link href={`/hoc-vien/giang-vien/${coach.slug}`} className="mt-2 text-[13px] text-muted underline underline-offset-2">
                    Xem hồ sơ
                  </Link>
                </div>
                <div className="grid content-start gap-3">
                  {free.length === 0 && <p className="sub">Coach chưa mở giờ rảnh. Bạn nhắn tin để hẹn lịch nhé.</p>}
                  {free.map(({ date, slot }, i) => (
                    <Link key={`${date}-${slot.id}`} href={`/hoc-vien/giang-vien/${coach.slug}?slot=${slot.id}&ngay=${date}#dat-lich`} className="flex items-center justify-between gap-4">
                      <span className={`dcard ${i === 1 ? "on" : ""}`}>
                        <b>{date.slice(8, 10)}</b>
                        <span>
                          <small>{MONTHS[Number(date.slice(5, 7))]}</small>
                          {dayLabel(date).split(",")[0]}
                        </span>
                      </span>
                      <span className="hide-m min-w-0 flex-1 truncate text-[14px] text-muted">{venueName(slot.venue_id) ?? ""}</span>
                      <span className="num text-[14px]">
                        {hhmm(slot.start_time)}–{hhmm(slot.end_time)}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </section>
          )}
        </div>

        <aside className="gpanel">
          <div>
            <h2 className="h2">Gói của tôi</h2>
            {/* Gói đã nghỉ (kể cả khoá trung tâm đã huỷ) không hiện ở đây; vẫn xem được ở Khoá học. */}
            {mine.length === 0 && <p className="sub">Bạn chưa có gói học nào.</p>}
            {mine.slice(0, 4).map((p) => {
              const left = packageLeft(p);
              return (
                <Link key={p.enrollment_id} href="/hoc-vien/khoa-hoc" className="flex items-center gap-3 py-2.5">
                  <span className="ricon">
                    <Icon name="book" size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate font-medium">{p.class_title}</b>
                    <span className="sub block">{p.status === "dang-hoc" ? (left != null ? `Còn ${left}/${p.sessions_total} buổi` : `Đã học ${p.used} buổi`) : PKG[p.status]?.[0]}</span>
                  </span>
                  <span className="kebab" aria-hidden>
                    <Icon name="more" size={18} />
                  </span>
                </Link>
              );
            })}
          </div>
          <div>
            <h2 className="h2">Tiến độ học</h2>
            <TickRing pct={pct} sub={total != null ? `${used}/${total} buổi` : "chưa có gói"} />
            <div className="mt-5 text-[13px] text-muted">Tiến độ gói</div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--color-track)]" aria-hidden>
              <div className="h-full rounded-full bg-navy" style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-3 grid gap-1.5 text-[13px]">
              <span className="flex items-center gap-1.5 text-muted">
                <Icon name="star" size={15} /> Chuỗi {streak} tuần học{thisWeek ? ` · ${hm(thisWeek.minutes)} tuần này` : ""}
              </span>
              {next && (
                <Link href="/hoc-vien/lich" className="flex items-center gap-1.5 font-medium">
                  Buổi tới: {next.class_title ?? "Buổi học"} · {dayLabel(vnDate(next.starts_at)).split(",")[0]} {dmy(vnDate(next.starts_at))}, {vnTime(next.starts_at)}
                  {next.teacher_name ? ` · ${coachLabel(next.teacher_name)}` : ""} <Icon name="right" size={15} />
                </Link>
              )}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
