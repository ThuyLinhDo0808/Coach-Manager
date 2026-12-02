// Thành phần dùng chung của khu học viên (lịch, gói, nhận xét, kỹ năng, video, chưa gắn hồ sơ).
import { ActionForm, Submit } from "@/components/action-form";
import { Icon } from "@/components/icon";
import { youtubeThumb } from "@/components/thumb";
import { canReportAbsence, coachLabel, isLateNotice, skillProgress, youtubeId } from "@/lib/portal";
import { type PortalCenter, type PortalSession } from "@/lib/student";
import { SKILLS } from "@/lib/teaching";
import { dayLabel, vnDate, vnTime } from "@/lib/time";
import { cancelAbsence, redeemLink, reportAbsence, studentSignOut } from "../actions";


export const ATT: Record<string, [string, string]> = { "co-mat": ["Có mặt", "good"], vang: ["Vắng", "bad"], "bao-nghi": ["Đã báo nghỉ", "warn"] };
export const PKG: Record<string, [string, string]> = { "dang-hoc": ["Đang học", "warn"], "tot-nghiep": ["Tốt nghiệp", "good"], nghi: ["Đã nghỉ", "n"] };


export function NotLinked({ linked }: { linked: boolean }) {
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
export const title = (s: PortalSession) => (s.kind === "hoc-thu" ? `Học thử${s.class_title ? ` · ${s.class_title}` : ""}` : `${s.class_title ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}` : ""}`);

export function SessionRow({ s, noticeHours, now, first }: { s: PortalSession; noticeHours: number; now: number; first?: boolean }) {
  const lateMarked = s.by_student && Boolean(s.late);
  const off = s.attendance === "bao-nghi" || lateMarked;
  const cancelled = s.status === "huy";
  const canReport = !off && canReportAbsence(s, now);
  const late = isLateNotice(s.starts_at, noticeHours, now);
  const canUndo = off && s.by_student && new Date(s.starts_at).getTime() > now;
  return (
    <div className="py-2.5">
      <div className="flex items-center gap-4 md:gap-5">
        <div className={`dcard flex-none md:!min-w-[190px] ${first ? "on" : ""}`}>
          <b>{vnDate(s.starts_at).slice(8, 10)}</b>
          <span>
            <small>Tháng {Number(vnDate(s.starts_at).slice(5, 7))}</small>
            {dayLabel(vnDate(s.starts_at)).split(",")[0]}
          </span>
        </div>
        <div className={`min-w-0 flex-1 ${cancelled ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-center gap-2">
            <b className="num text-[15px] font-semibold md:hidden">{vnTime(s.starts_at)}–{vnTime(s.ends_at)}</b>
            {cancelled && <span className="pill n">Buổi huỷ</span>}
            {s.makeup && <span className="pill good">Học bù</span>}
            {off && <span className="pill warn">{lateMarked ? "Đã báo muộn" : "Đã báo nghỉ"}</span>}
          </div>
          <div className="truncate font-medium">{title(s)}</div>
          <div className="text-[13px] text-muted">
            {[s.venue_name, coachLabel(s.teacher_name)].filter(Boolean).join(" · ") || "—"}
          </div>
          {s.venue_address && <div className="text-[13px] text-faint">{s.venue_address}</div>}
          {off && s.note && <div className="mt-1 text-[13px] text-faint">Lý do: {s.note}</div>}
        </div>
        <div className="num hidden text-[14.5px] whitespace-nowrap md:block">
          {vnTime(s.starts_at)}–{vnTime(s.ends_at)}
        </div>
      </div>
      {!cancelled && (s.maps_url || canReport || canUndo) && (
        <div className="mt-2 flex flex-wrap gap-2 md:pl-[210px]">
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

export function Feedback({ center }: { center: PortalCenter }) {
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

export function Skills({ center }: { center: PortalCenter }) {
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
                    <span key={n} className="h-2 flex-1 rounded-full" style={{ background: r.latest != null && n <= r.latest ? "var(--color-navy)" : "var(--color-track)" }} />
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

export function Videos({ center }: { center: PortalCenter }) {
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
