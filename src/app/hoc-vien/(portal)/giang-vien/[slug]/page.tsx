import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { RichText } from "@/components/rich-text";
import { getTeamMember } from "@/lib/data";
import { firstWindows } from "@/lib/free-times";
import { getFreeTimes } from "@/lib/free-times-data";
import { dayLabel } from "@/lib/time";
import { startChat } from "../../../actions";
import { BookingForm } from "../../../_ui/booking";
import { portalContext } from "../../../_ui/context";
import { MONTHS } from "../../../_ui/helpers";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const t = await getTeamMember((await params).slug);
  return { title: t?.display_name ?? "Giảng viên" };
}

/** Hồ sơ một coach trong khu học viên: giới thiệu, giờ trống (khung giờ dạy − lịch đã kín), đặt lịch, nhắn tin. */
export default async function TeacherProfile({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ gio?: string }> }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const { center } = await portalContext();
  if (!center) return null;
  const t = await getTeamMember(slug);
  if (!t) notFound();
  const times = t.user_id ? await getFreeTimes(center.coach_id, t.user_id) : [];
  const free = firstWindows(times, 4);
  const stats = [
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
          {/* Giới thiệu trình bày như trang hồ sơ công khai /doi-ngu/<mã> (RichText: tiêu đề, gạch đầu dòng, in đậm). */}
          {t.bio && (
            <section>
              <h2 className="h2">Giới thiệu</h2>
              <RichText text={t.bio} />
            </section>
          )}
          {t.teaching_style.length > 0 && (
            <section>
              <h2 className="h2">Phong cách giảng dạy</h2>
              <ul className="grid gap-2">
                {t.teaching_style.map((x) => (
                  <li key={x} className="flex gap-2.5 text-[14.5px]">
                    <Icon name="check" size={16} className="mt-0.5 flex-none text-navy" />
                    <span>{x}</span>
                  </li>
                ))}
              </ul>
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
            <h2 className="h2">Giờ trống gần nhất</h2>
            {/* Không có giờ trống: không để ngõ cụt — nút nhắn tin ngay tại đây (05/12/2026). */}
            {free.length === 0 && (
              <div className="grid gap-3">
                <p className="sub">{t.display_name} chưa có giờ trống trong 2 tuần tới. Bạn nhắn tin để hẹn lịch nhé.</p>
                <form action={startChat}>
                  <input type="hidden" name="coach_id" value={center.coach_id} />
                  {t.user_id && <input type="hidden" name="staff" value={t.user_id} />}
                  <button className="btn primary w-full">
                    <Icon name="chat" size={16} /> {t.user_id ? `Nhắn tin cho ${t.display_name}` : "Nhắn tin cho trung tâm"}
                  </button>
                </form>
              </div>
            )}
            <div className="grid gap-2.5">
              {free.map(({ date, from, to, starts_at }, i) => (
                <Link key={starts_at} href={`/hoc-vien/giang-vien/${t.slug}?gio=${encodeURIComponent(starts_at)}#dat-lich`} className="flex items-center justify-between gap-3" scroll={false}>
                  <span className={`dcard !min-w-[150px] ${(sp.gio ? sp.gio === starts_at : i === 0) ? "on" : ""}`}>
                    <b>{date.slice(8, 10)}</b>
                    <span>
                      <small>{MONTHS[Number(date.slice(5, 7))]}</small>
                      {dayLabel(date).split(",")[0]}
                    </span>
                  </span>
                  <span className="num text-[14px]">
                    {from}–{to}
                  </span>
                </Link>
              ))}
            </div>
          </div>
          {t.user_id && times.length > 0 && (
            <div>
              <h2 className="h2">Đặt lịch</h2>
              <BookingForm coachId={center.coach_id} staff={t.user_id} free={times} defaultStart={sp.gio} needPhone={false} />
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
