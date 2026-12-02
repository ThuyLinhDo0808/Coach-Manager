import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { getFreeSlots, getTeamMember, getVenues } from "@/lib/data";
import { dayLabel } from "@/lib/time";
import { startChat } from "../../../actions";
import { BookingForm } from "../../../_ui/booking";
import { portalContext } from "../../../_ui/context";
import { hhmm, MONTHS, nextFreeDays, slotsOf, WEEKDAYS } from "../../../_ui/helpers";
import { vnDate } from "@/lib/time";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const t = await getTeamMember((await params).slug);
  return { title: t?.display_name ?? "Giảng viên" };
}

/** Hồ sơ một coach trong khu học viên: giới thiệu, giờ rảnh, đặt lịch, nhắn tin. */
export default async function TeacherProfile({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ slot?: string; ngay?: string }> }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { center } = await portalContext();
  if (!center) return null;
  const [t, slots, venues] = await Promise.all([getTeamMember(slug), getFreeSlots(), getVenues()]);
  if (!t) notFound();
  const mine = slotsOf(slots, t.user_id);
  const venueName = (id: string | null) => venues.find((v) => v.id === id)?.name;
  const free = nextFreeDays(mine, vnDate(), 4);
  const stats = [
    t.dupr != null ? ["DUPR", String(t.dupr)] : null,
    t.stat_years ? ["Năm kinh nghiệm", t.stat_years] : null,
    t.stat_students ? ["Học viên", t.stat_students] : null,
    t.stat_hours ? ["Giờ dạy", t.stat_hours] : null,
  ].filter((x): x is string[] => Boolean(x));

  return (
    <>
      <Link href="/hoc-vien/giang-vien" className="btn mb-5">
        <Icon name="left" size={15} /> Giảng viên
      </Link>
      <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid min-w-0 gap-8">
          <section className="flex flex-col gap-5 rounded-[24px] bg-[var(--color-soft)] p-6 sm:flex-row sm:items-center">
            <Avatar name={t.display_name} url={t.avatar_url} size={96} />
            <div className="min-w-0 flex-1">
              <h1 className="text-[26px] font-semibold tracking-tight">{t.display_name}</h1>
              <div className="text-muted">{[t.title ?? "Coach", t.area].filter(Boolean).join(" · ")}</div>
              {t.tagline && <p className="mt-2 text-[14.5px]">{t.tagline}</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <a href="#dat-lich" className="btn primary">
                  <Icon name="cal" size={16} /> Đặt lịch
                </a>
                {t.user_id && (
                  <form action={startChat}>
                    <input type="hidden" name="coach_id" value={center.coach_id} />
                    <input type="hidden" name="staff" value={t.user_id} />
                    <button className="btn">
                      <Icon name="chat" size={16} /> Nhắn tin
                    </button>
                  </form>
                )}
                <Link href={`/doi-ngu/${t.slug}`} className="btn" target="_blank">
                  Hồ sơ công khai
                </Link>
              </div>
            </div>
          </section>
          {stats.length > 0 && (
            <div className="kstrip rounded-[20px] bg-[var(--color-card)] shadow-[var(--ring)] !border-b-0">
              {stats.map(([l, v]) => (
                <a key={l}>
                  <span className="l">{l}</span>
                  <b>{v}</b>
                </a>
              ))}
            </div>
          )}
          {t.bio && (
            <section>
              <h2 className="h2">Giới thiệu</h2>
              <p className="whitespace-pre-line text-muted">{t.bio}</p>
            </section>
          )}
          {t.strengths.length > 0 && (
            <section>
              <h2 className="h2">Điểm mạnh</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                {t.strengths.map((s) => (
                  <div key={s.title} className="rounded-[18px] bg-[var(--color-soft)] p-4">
                    <b className="font-semibold">{s.title}</b>
                    <p className="sub mt-1">{s.text}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
          {t.experience.length > 0 && (
            <section>
              <h2 className="h2">Kinh nghiệm</h2>
              {t.experience.map((e) => (
                <div key={`${e.year}-${e.title}`} className="trow grid-cols-[64px_minmax(0,1fr)] !px-2">
                  <b className="num">{e.year}</b>
                  <span>
                    <b className="block font-medium">{e.title}</b>
                    {e.detail && <span className="sub">{e.detail}</span>}
                  </span>
                </div>
              ))}
            </section>
          )}
        </div>

        <aside className="gpanel" id="dat-lich">
          <div>
            <h2 className="h2">Giờ rảnh gần nhất</h2>
            {free.length === 0 && <p className="sub">Coach chưa mở giờ rảnh. Bạn nhắn tin để hẹn lịch nhé.</p>}
            <div className="grid gap-2.5">
              {free.map(({ date, slot }, i) => (
                <Link key={`${date}-${slot.id}`} href={`/hoc-vien/giang-vien/${t.slug}?slot=${slot.id}&ngay=${date}#dat-lich`} className="flex items-center justify-between gap-3" scroll={false}>
                  <span className={`dcard !min-w-[150px] ${(sp.ngay ? sp.ngay === date && sp.slot === slot.id : i === 0) ? "on" : ""}`}>
                    <b>{date.slice(8, 10)}</b>
                    <span>
                      <small>{MONTHS[Number(date.slice(5, 7))]}</small>
                      {dayLabel(date).split(",")[0]}
                    </span>
                  </span>
                  <span className="num text-[14px]">
                    {hhmm(slot.start_time)}–{hhmm(slot.end_time)}
                  </span>
                </Link>
              ))}
            </div>
          </div>
          {mine.length > 0 && (
            <div>
              <h2 className="h2">Đặt lịch</h2>
              <BookingForm
                coachId={center.coach_id}
                staff={t.user_id}
                slots={mine}
                defaultSlot={sp.slot ?? free[0]?.slot.id}
                defaultDate={sp.ngay ?? free[0]?.date}
                needPhone={false}
                venueName={venueName}
              />
            </div>
          )}
          {mine.length > 0 && (
            <div>
              <h2 className="h2">Lịch rảnh hằng tuần</h2>
              {mine.map((s) => (
                <div key={s.id} className="flex justify-between gap-2 py-1.5 text-[13.5px]">
                  <span>{WEEKDAYS[s.weekday]}</span>
                  <span className="num text-muted">
                    {hhmm(s.start_time)}–{hhmm(s.end_time)}
                    {venueName(s.venue_id) ? ` · ${venueName(s.venue_id)}` : ""}
                  </span>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
