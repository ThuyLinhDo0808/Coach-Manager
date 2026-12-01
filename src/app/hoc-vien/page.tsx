import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { LogoMark } from "@/components/public-shell";
import { youtubeThumb } from "@/components/thumb";
import { getCoach } from "@/lib/data";
import { currentAccount } from "@/lib/home";
import { canReportAbsence, coachLabel, isLateNotice, packageLeft, skillProgress, youtubeId } from "@/lib/portal";
import { getPortal, requireStudent, type PortalCenter, type PortalSession } from "@/lib/student";
import { SKILLS } from "@/lib/teaching";
import { dayLabel, nowMs, vnDate, vnTime } from "@/lib/time";
import { cancelAbsence, redeemLink, reportAbsence, studentSignOut } from "./actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Khu học viên", robots: { index: false } };

const TABS = [
  ["lich", "Lịch học", "cal"],
  ["goi", "Gói buổi", "book"],
  ["nhan-xet", "Nhận xét", "chat"],
  ["ky-nang", "Kỹ năng", "chart"],
  ["video", "Video", "play"],
] as const;
type Tab = (typeof TABS)[number][0];

const ATT: Record<string, [string, string]> = { "co-mat": ["Có mặt", "good"], vang: ["Vắng", "bad"], "bao-nghi": ["Đã báo nghỉ", "warn"] };
const PKG: Record<string, [string, string]> = { "dang-hoc": ["Đang học", "warn"], "tot-nghiep": ["Tốt nghiệp", "good"], nghi: ["Đã nghỉ", "n"] };

export default async function HocVienPage({ searchParams }: { searchParams: Promise<{ tab?: string; tt?: string; "da-gan"?: string }> }) {
  const sp = await searchParams;
  const me = await requireStudent();
  const [coach, centers, acc] = await Promise.all([getCoach(), getPortal(), currentAccount()]);
  const center = centers.find((c) => c.coach_id === sp.tt) ?? centers.find((c) => c.coach_id === coach?.id) ?? centers[0];
  const tab: Tab = TABS.some(([k]) => k === sp.tab) ? (sp.tab as Tab) : "lich";
  const brand = coach?.display_name ?? center?.center_name ?? "Trung tâm pickleball";
  const href = (t: Tab) => `/hoc-vien?tab=${t}${center && centers.length > 1 ? `&tt=${center.coach_id}` : ""}`;

  const who = center?.student.full_name ?? me.name ?? me.email;
  const tabLabel = TABS.find(([k]) => k === tab)?.[1] ?? "Lịch học";
  const signOut = (
    <form action={studentSignOut}>
      <button className="iconbtn" aria-label="Đăng xuất" title="Đăng xuất">
        <Icon name="out" size={17} />
      </button>
    </form>
  );

  // Mẫu Tutelo: thanh biểu tượng hẹp (các mục khu học viên) + khung trắng bo lớn; cột phải là buổi tới, gói, tiến độ.
  return (
    <div className="app railed">
      <aside className="rail" aria-label="Mục khu học viên">
        <Link href="/hoc-vien" className="mb-4 !h-auto !w-auto !rounded-[12px] hover:!bg-transparent" title={brand}>
          <LogoMark name={brand} url={coach?.avatar_url} />
        </Link>
        {center &&
          TABS.map(([k, label, icon]) => (
            <Link key={k} href={href(k)} className={tab === k ? "on" : ""} title={label} aria-label={label} aria-current={tab === k ? "page" : undefined} scroll={false}>
              <Icon name={icon} size={20} />
            </Link>
          ))}
      </aside>
      <div className="panel">
        <div className="mtop">
          <Link href="/hoc-vien" className="logo min-w-0">
            <LogoMark name={brand} url={coach?.avatar_url} />
            <span className="truncate">{brand}</span>
          </Link>
          <div className="flex items-center gap-2">
            <Avatar name={who} size={34} soft />
            {signOut}
          </div>
        </div>
        <header className="topbar">
          <div className="crumbs">
            <span>Khu học viên</span>
            {center && (
              <>
                <span aria-hidden>/</span>
                <b>{tabLabel}</b>
              </>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            {acc?.staff && (
              <Link href="/quan-ly" className="btn sm">
                Khu làm việc
              </Link>
            )}
            <span className="flex items-center gap-2.5 pr-1">
              <Avatar name={who} size={36} soft />
              <span className="hidden text-[14px] font-medium lg:inline">{who}</span>
            </span>
            {signOut}
          </div>
        </header>
        <main className="main">
          {!center ? (
            <NotLinked linked={Boolean(me.nzUserId)} />
          ) : (
            <>
              <div className="phead">
                <div className="min-w-0">
                  <h1>Chào {center.student.full_name.trim().split(/\s+/).pop()}</h1>
                  <p>
                    Học viên {center.center_name}
                    {center.student.dupr_current != null && ` · DUPR ${center.student.dupr_start ?? "?"} → ${center.student.dupr_current}`}
                  </p>
                </div>
                {centers.length > 1 && (
                  <div className="acts">
                    {centers.map((c) => (
                      <Link key={c.coach_id} href={`/hoc-vien?tab=${tab}&tt=${c.coach_id}`} className={`btn sm ${c.coach_id === center.coach_id ? "navy" : ""}`}>
                        {c.center_name}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
              {sp["da-gan"] && (
                <div className="mb-4 rounded-[14px] bg-goodbg px-4 py-3 text-[13px] font-medium text-good" role="status">
                  Đã gắn tài khoản với hồ sơ học viên của bạn.
                </div>
              )}
              <nav className="seg only-m mb-4" aria-label="Mục khu học viên">
                {TABS.map(([k, label]) => (
                  <Link key={k} href={href(k)} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined} scroll={false}>
                    {label}
                  </Link>
                ))}
              </nav>
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
                <div className="min-w-0">
                  {tab === "lich" && <Schedule center={center} />}
                  {tab === "goi" && <Packages center={center} />}
                  {tab === "nhan-xet" && <Feedback center={center} />}
                  {tab === "ky-nang" && <Skills center={center} />}
                  {tab === "video" && <Videos center={center} />}
                </div>
                <Aside center={center} />
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

function NotLinked({ linked }: { linked: boolean }) {
  return (
    <div className="mx-auto grid max-w-[520px] gap-4 pt-6">
      <div className="card">
        <h1 className="h2 mb-1">Gắn hồ sơ học viên</h1>
        {linked ? (
          <>
            <p className="mb-4 text-muted">
              Nhập mã liên kết trung tâm gửi cho bạn (dạng <b>NZA-XXXX-XXXX</b>) để xem lịch học, số buổi còn lại và nhận xét của coach. Chưa có mã thì nhắn trung tâm xin mã nhé.
            </p>
            <ActionForm action={redeemLink} className="grid gap-3">
              <label className="field">
                <span>Mã liên kết</span>
                <input name="code" className="input" required autoComplete="off" autoCapitalize="characters" placeholder="NZA-XXXX-XXXX" style={{ letterSpacing: "0.06em" }} />
              </label>
              <Submit pendingText="Đang gắn…">Gắn hồ sơ</Submit>
            </ActionForm>
          </>
        ) : (
          <>
            <p className="mb-4 text-muted">Tài khoản này không đăng nhập bằng NexusZone nên chưa xem được khu học viên.</p>
            <form action={studentSignOut}>
              <button className="btn primary">Đăng nhập lại bằng NexusZone</button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

/** Cột phải (mẫu Tutelo): buổi tiếp theo, gói đang học, vòng tiến độ của gói. */
function Aside({ center }: { center: PortalCenter }) {
  const now = nowMs();
  const next = center.sessions.find((s) => new Date(s.starts_at).getTime() > now && s.status !== "huy" && s.attendance !== "bao-nghi");
  const active = center.packages.find((p) => p.status === "dang-hoc");
  const left = active ? packageLeft(active) : null;
  const total = active?.sessions_total ?? null;
  const used = total != null && left != null ? total - left : null;
  const pct = total ? Math.round(((used ?? 0) / total) * 100) : 0;
  const attended = center.sessions.filter((s) => s.attendance === "co-mat").length;
  const TICKS = 44;
  return (
    <aside className="order-first grid gap-5 rounded-[24px] bg-[#f1f3f6] p-5 lg:order-none">
      <div>
        <h2 className="h2 mb-3">Buổi tiếp theo</h2>
        {next ? (
          <div className="flex items-center gap-3 rounded-[18px] bg-navy p-3.5 text-white">
            <div className="text-center">
              <div className="text-[26px] leading-none font-semibold tracking-tight">{vnDate(next.starts_at).slice(8, 10)}</div>
              <div className="mt-1 text-[11.5px] text-white/70">Th{Number(vnDate(next.starts_at).slice(5, 7))}</div>
            </div>
            <div className="min-w-0 flex-1 border-l border-white/15 pl-3">
              <div className="text-[13px] text-white/70">{dayLabel(vnDate(next.starts_at)).split(",")[0]} · {vnTime(next.starts_at)}–{vnTime(next.ends_at)}</div>
              <b className="block truncate font-medium">{next.class_title ?? "Buổi học"}{next.seq ? ` · buổi ${next.seq}` : ""}</b>
              <div className="truncate text-[12.5px] text-white/70">{[next.venue_name, coachLabel(next.teacher_name)].filter(Boolean).join(" · ")}</div>
            </div>
          </div>
        ) : (
          <div className="sub">Chưa có lịch trong 60 ngày tới.</div>
        )}
      </div>

      <div>
        <h2 className="h2 mb-2">Gói của tôi</h2>
        {center.packages.length === 0 && <div className="sub">Chưa có gói buổi nào.</div>}
        {center.packages.slice(0, 4).map((p) => {
          const l = packageLeft(p);
          return (
            <div key={p.enrollment_id} className="flex items-center gap-3 py-2">
              <span className="inline-flex size-11 flex-none items-center justify-center rounded-full bg-navy text-white">
                <Icon name="book" size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <b className="block truncate font-medium">{p.class_title}</b>
                <div className="sub">{p.status === "dang-hoc" ? (l != null ? `Còn ${l}/${p.sessions_total} buổi` : "Trả theo buổi") : PKG[p.status]?.[0]}</div>
              </div>
            </div>
          );
        })}
      </div>

      {total != null && (
        <div>
          <h2 className="h2 mb-2">Tiến độ gói</h2>
          <div className="relative mx-auto my-2 size-[180px]" role="img" aria-label={`Đã học ${used}/${total} buổi`}>
            <svg viewBox="0 0 180 180" className="size-full">
              {Array.from({ length: TICKS }, (_, i) => {
                const a = (i / TICKS) * Math.PI * 2 - Math.PI / 2;
                const on = i / TICKS < pct / 100;
                return <line key={i} x1={90 + Math.cos(a) * 66} y1={90 + Math.sin(a) * 66} x2={90 + Math.cos(a) * 84} y2={90 + Math.sin(a) * 84} stroke={on ? "#0b1f3f" : "#d5dae3"} strokeWidth={5} strokeLinecap="round" />;
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <b className="text-[34px] leading-none font-semibold tracking-tight">{pct}%</b>
              <span className="sub mt-1">{used}/{total} buổi</span>
            </div>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#dde2ea]" aria-hidden>
            <div className="h-full rounded-full bg-navy" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-3 grid gap-1 text-[13px] text-muted">
            <span>Đã đi học {attended} buổi trong 60 ngày qua</span>
            {center.student.dupr_current != null && <span>DUPR {center.student.dupr_start != null && center.student.dupr_start !== center.student.dupr_current ? `${center.student.dupr_start} → ` : ""}{center.student.dupr_current}</span>}
          </div>
        </div>
      )}
    </aside>
  );
}

function Schedule({ center }: { center: PortalCenter }) {
  const now = nowMs();
  const upcoming = center.sessions.filter((s) => new Date(s.ends_at).getTime() >= now);
  const past = center.sessions.filter((s) => new Date(s.ends_at).getTime() < now).reverse();
  return (
    <div className="grid items-start gap-5">
      <section className="card">
        <h2 className="h2">Sắp tới</h2>
        <p className="mb-2 text-[13px] text-muted">Báo nghỉ trước {center.notice_hours} giờ để không mất buổi (theo quy định lớp học của trung tâm). Báo sau hạn vẫn được ghi nhưng tính như vắng.</p>
        {upcoming.length === 0 && <p className="py-3 text-muted">Chưa có buổi nào trong 60 ngày tới.</p>}
        {upcoming.map((s, i) => (
          <SessionRow key={s.id} s={s} noticeHours={center.notice_hours} now={now} first={i === 0} />
        ))}
      </section>
      <section className="card">
        <h2 className="h2">Đã học</h2>
        {past.length === 0 && <p className="py-3 text-muted">Chưa có buổi nào trong 60 ngày qua.</p>}
        {past.map((s) => {
          const att = s.status === "huy" ? (["Buổi huỷ", "n"] as const) : s.attendance ? ATT[s.attendance] : null;
          return (
            <div key={s.id} className="divide-row flex items-center gap-3 py-2.5 first:border-t-0">
              <div className="datebox soft">
                <small>{dayLabel(vnDate(s.starts_at)).split(",")[0]}</small>
                <b className="num">{vnDate(s.starts_at).slice(8, 10)}/{vnDate(s.starts_at).slice(5, 7)}</b>
              </div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{title(s)}</div>
                <div className="text-[13px] text-faint">{vnTime(s.starts_at)}{s.teacher_name ? ` · ${s.teacher_name}` : ""}</div>
              </div>
              {att ? <span className={`pill ${att[1]}`}>{att[0]}</span> : <span className="text-faint">—</span>}
            </div>
          );
        })}
      </section>
    </div>
  );
}

const title = (s: PortalSession) => (s.kind === "hoc-thu" ? `Học thử${s.class_title ? ` · ${s.class_title}` : ""}` : `${s.class_title ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}` : ""}`);

function SessionRow({ s, noticeHours, now, first }: { s: PortalSession; noticeHours: number; now: number; first?: boolean }) {
  const lateMarked = s.by_student && Boolean(s.late);
  const off = s.attendance === "bao-nghi" || lateMarked;
  const cancelled = s.status === "huy";
  const canReport = !off && canReportAbsence(s, now);
  const late = isLateNotice(s.starts_at, noticeHours, now);
  const canUndo = off && s.by_student && new Date(s.starts_at).getTime() > now;
  return (
    <div className="divide-row py-3 first:border-t-0">
      <div className="flex items-start gap-3">
        <div className={`datebox ${first ? "on" : ""}`}>
          <small>{dayLabel(vnDate(s.starts_at)).split(",")[0]}</small>
          <b className="num">{vnDate(s.starts_at).slice(8, 10)}/{vnDate(s.starts_at).slice(5, 7)}</b>
        </div>
        <div className={`min-w-0 flex-1 ${cancelled ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-center gap-2">
            <b className="display num text-[17px] text-navy">{vnTime(s.starts_at)}–{vnTime(s.ends_at)}</b>
            {cancelled && <span className="pill n">Buổi huỷ</span>}
            {s.makeup && <span className="pill good">Học bù</span>}
            {off && <span className="pill warn">{lateMarked ? "Đã báo muộn" : "Đã báo nghỉ"}</span>}
          </div>
          <div className="font-semibold">{title(s)}</div>
          <div className="text-[13px] text-muted">
            {[s.venue_name, coachLabel(s.teacher_name)].filter(Boolean).join(" · ") || "—"}
          </div>
          {s.venue_address && <div className="text-[13px] text-faint">{s.venue_address}</div>}
          {off && s.note && <div className="mt-1 text-[13px] text-faint">Lý do: {s.note}</div>}
        </div>
      </div>
      {!cancelled && (s.maps_url || canReport || canUndo) && (
        <div className="mt-2 flex flex-wrap gap-2 pl-[68px]">
          {s.maps_url && (
            <a href={s.maps_url} target="_blank" rel="noopener noreferrer" className="btn sm ghost">
              <Icon name="map" size={14} /> Bản đồ
            </a>
          )}
          {canUndo && (
            <form action={cancelAbsence}>
              <input type="hidden" name="session_id" value={s.id} />
              <button className="btn sm ghost">Đi học lại</button>
            </form>
          )}
          {canReport && (
            <details className="[&[open]]:w-full">
              <summary className="btn sm ghost inline-flex cursor-pointer list-none">{late ? "Báo nghỉ (muộn)" : "Báo nghỉ buổi này"}</summary>
              <ActionForm action={reportAbsence} className="mt-2 grid gap-2">
                {late && <p className="text-[13px] text-warn">Đã quá hạn báo nghỉ ({noticeHours} giờ trước buổi): buổi này vẫn tính như vắng theo quy định. Coach sẽ xem lý do và có thể không trừ buổi.</p>}
                <input type="hidden" name="session_id" value={s.id} />
                <input name="note" className="input" maxLength={300} placeholder="Lý do (không bắt buộc)" />
                <Submit className="btn navy" pendingText="Đang gửi…">Gửi báo nghỉ</Submit>
              </ActionForm>
            </details>
          )}
        </div>
      )}
    </div>
  );
}

function Packages({ center }: { center: PortalCenter }) {
  if (!center.packages.length) return <div className="card text-muted">Bạn chưa có gói học nào ở trung tâm.</div>;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {center.packages.map((p) => {
        const left = packageLeft(p);
        const pct = p.sessions_total ? Math.min(100, Math.round((p.used / p.sessions_total) * 100)) : 0;
        const st = PKG[p.status] ?? [p.status, "n"];
        return (
          <div key={p.enrollment_id} className="card">
            <div className="flex items-start justify-between gap-2">
              <h3 className="h3 min-w-0">{p.class_title}</h3>
              <span className={`pill ${st[1]}`}>{st[0]}</span>
            </div>
            {p.sessions_total != null ? (
              <>
                <div className="mt-3 flex items-end justify-between">
                  <div>
                    <div className="num text-[28px] font-extrabold leading-none">{left}</div>
                    <div className="text-[13px] text-muted">buổi còn lại</div>
                  </div>
                  <div className="num text-right text-[13px] text-muted">Đã học {p.used}/{p.sessions_total}</div>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-page" role="progressbar" aria-valuenow={p.used} aria-valuemin={0} aria-valuemax={p.sessions_total} aria-label="Số buổi đã học">
                  <div className="h-full rounded-full bg-navy" style={{ width: `${pct}%` }} />
                </div>
              </>
            ) : (
              <p className="mt-3 text-muted">Trả theo buổi · đã học {p.used} buổi.</p>
            )}
            {p.final_dupr != null && <p className="mt-3 text-[13px] text-muted">DUPR khi tốt nghiệp: <b className="text-ink">{p.final_dupr}</b></p>}
          </div>
        );
      })}
    </div>
  );
}

function Feedback({ center }: { center: PortalCenter }) {
  if (!center.feedback.length) return <div className="card text-muted">Chưa có nhận xét nào. Sau mỗi buổi, coach sẽ ghi nhận xét cho bạn ở đây.</div>;
  return (
    <div className="grid gap-3">
      {center.feedback.map((f) => {
        const yt = youtubeId(f.video_url);
        return (
          <article key={f.session_id} className="card">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="h3">{f.class_title ?? "Buổi học"}{f.seq ? ` · buổi ${f.seq}` : ""}</h3>
              <span className="text-[13px] text-faint">{dayLabel(vnDate(f.starts_at))}{f.teacher_name ? ` · ${coachLabel(f.teacher_name)}` : ""}</span>
            </div>
            {SKILLS.some(([k]) => f.scores?.[k]) && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {SKILLS.filter(([k]) => f.scores?.[k]).map(([k, label]) => (
                  <span key={k} className="chip">{label} <b className="num">{f.scores[k]}/5</b></span>
                ))}
              </div>
            )}
            {f.comment && <p className="mt-2 whitespace-pre-line">{f.comment}</p>}
            {(f.video_url || f.homework) && (
              <div className="mt-3 flex flex-wrap gap-2">
                {f.video_url && (
                  <a href={f.video_url} target="_blank" rel="noopener noreferrer" className="btn sm ghost">
                    <Icon name="play" size={14} /> {yt ? "Video buổi học" : "Mở video buổi học"}
                  </a>
                )}
                {f.homework?.youtube_id && (
                  <a href={`https://www.youtube.com/watch?v=${f.homework.youtube_id}`} target="_blank" rel="noopener noreferrer" className="btn sm ghost">
                    <Icon name="video" size={14} /> Bài tập: {f.homework.title}
                  </a>
                )}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function Skills({ center }: { center: PortalCenter }) {
  const rows = skillProgress(center.feedback);
  const { dupr_start: start, dupr_current: cur } = center.student;
  const hasScores = rows.some((r) => r.latest != null);
  return (
    <div className="grid items-start gap-4 md:grid-cols-[1fr_1.4fr]">
      <section className="card">
        <h2 className="h2">DUPR</h2>
        {cur != null || start != null ? (
          <div className="flex items-end gap-3">
            <div>
              <div className="text-[13px] text-muted">Lúc vào học</div>
              <div className="num text-[22px] font-bold">{start ?? "—"}</div>
            </div>
            <Icon name="right" size={18} className="mb-2 text-faint" />
            <div>
              <div className="text-[13px] text-muted">Hiện tại</div>
              <div className="num text-[28px] font-extrabold">{cur ?? "—"}</div>
            </div>
            {start != null && cur != null && cur !== start && (
              <span className={`pill ${cur > start ? "good" : "n"} mb-2`}>{cur > start ? "+" : ""}{Math.round((cur - start) * 100) / 100}</span>
            )}
          </div>
        ) : (
          <p className="text-muted">Chưa có DUPR. Điểm DUPR trên NexusZone sẽ tự cập nhật về đây.</p>
        )}
      </section>
      <section className="card">
        <h2 className="h2">Kỹ năng theo nhận xét của coach</h2>
        {!hasScores ? (
          <p className="text-muted">Chưa có điểm kỹ năng. Coach chấm 1–5 cho từng kỹ năng sau mỗi buổi.</p>
        ) : (
          <div className="grid gap-3.5">
            {rows.map((r) => (
              <div key={r.key}>
                <div className="flex items-baseline justify-between gap-2">
                  <b>{r.label}</b>
                  <span className="num text-[13px] text-muted">
                    {r.latest != null ? <>{r.first !== r.latest && <>{r.first} → </>}<b className="text-ink">{r.latest}/5</b></> : "—"}
                  </span>
                </div>
                <div className="mt-1.5 flex gap-1" aria-hidden>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <span key={n} className="h-2 flex-1 rounded-full" style={{ background: r.latest != null && n <= r.latest ? "var(--color-navy)" : "#e8e8ed" }} />
                  ))}
                </div>
                {r.points.length > 1 && <div className="mt-1 text-[12px] text-faint">{r.points.length} lần chấm: {r.points.join(" · ")}</div>}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Videos({ center }: { center: PortalCenter }) {
  const own = center.feedback.filter((f) => f.video_url);
  if (!center.videos.length && !own.length) return <div className="card text-muted">Chưa có video riêng cho học viên.</div>;
  return (
    <div className="grid gap-4">
      {own.length > 0 && (
        <section className="card">
          <h2 className="h2">Video buổi học của bạn</h2>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {own.map((f) => {
              const yt = youtubeId(f.video_url);
              return (
                <a key={f.session_id} href={f.video_url!} target="_blank" rel="noopener noreferrer" className="block min-w-0">
                  {yt ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={youtubeThumb(yt)} alt="" className="aspect-video w-full rounded-[14px] object-cover" loading="lazy" />
                  ) : (
                    <div className="grid aspect-video w-full place-items-center rounded-[14px] bg-page text-faint"><Icon name="play" /></div>
                  )}
                  <div className="mt-1.5 truncate font-semibold">{f.class_title ?? "Buổi học"}{f.seq ? ` · buổi ${f.seq}` : ""}</div>
                  <div className="text-[13px] text-faint">{dayLabel(vnDate(f.starts_at))}</div>
                </a>
              );
            })}
          </div>
        </section>
      )}
      {center.videos.length > 0 && (
        <section className="card">
          <h2 className="h2">Bài học dành cho học viên</h2>
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-3">
            {center.videos.map((v) => (
              <a key={v.id} href={`https://www.youtube.com/watch?v=${v.youtube_id}`} target="_blank" rel="noopener noreferrer" className="block min-w-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={youtubeThumb(v.youtube_id)} alt="" className="aspect-video w-full rounded-[14px] object-cover" loading="lazy" />
                <div className="mt-1.5 line-clamp-2 font-semibold">{v.title}</div>
                <div className="text-[13px] text-faint">{[v.level, v.duration_text].filter(Boolean).join(" · ") || "—"}</div>
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
