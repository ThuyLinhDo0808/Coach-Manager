import { ActionForm, Submit } from "@/components/action-form";
import { addMakeup, createMakeupSession, removeMakeup } from "@/app/quan-ly/_actions/teaching";
import type { Attendance, Makeup, SessionRow } from "@/lib/teaching";
import { dayLabel, dmy, vnDate, vnTime } from "@/lib/time";

type Option = { id: string; label: string };

/**
 * Học bù của gói đang học: buổi đã báo nghỉ, các lượt bù đã xếp, và hai cách xếp bù —
 * ghép vào buổi có sẵn của lớp khác hoặc tạo buổi bù riêng. Database kiểm tra giới hạn số buổi bù và hạn bù.
 */
export function MakeupCard({
  enrollmentId, classTitle, makeups, sessions, missed, attendance, upcoming, teachers, venues, maxMakeups, makeupDays, canEdit, base,
}: {
  enrollmentId: string;
  classTitle: string;
  makeups: Makeup[];
  /** Buổi của các lượt bù và buổi nghỉ (để hiện ngày giờ). */
  sessions: SessionRow[];
  /** Buổi của lớp mà học viên đã báo nghỉ. */
  missed: SessionRow[];
  attendance: Attendance[];
  upcoming: Option[];
  teachers: Option[];
  venues: Option[];
  maxMakeups: number;
  makeupDays: number;
  canEdit: boolean;
  base: string;
}) {
  const sessionOf = (id: string | null) => sessions.find((s) => s.id === id) ?? missed.find((s) => s.id === id);
  const when = (s: SessionRow | undefined) => (s ? `${dayLabel(vnDate(s.starts_at)).split(",")[0]} ${dmy(vnDate(s.starts_at))} · ${vnTime(s.starts_at)}` : "—");
  const mine = makeups.filter((m) => m.enrollment_id === enrollmentId);
  const used = mine.length;
  const full = maxMakeups <= 0 || used >= maxMakeups;
  const missedOptions = missed.map((s) => ({ id: s.id, label: `${when(s)}${s.seq ? ` · buổi ${s.seq}` : ""}` }));
  const missedDefault = missedOptions.find((o) => !mine.some((m) => m.missed_session_id === o.id))?.id ?? "";

  return (
    <section className="card mb-4" id="hoc-bu">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="h2 mb-0">Học bù · {classTitle}</h2>
        <span className={`pill ${maxMakeups <= 0 ? "n" : full ? "warn" : "good"}`}>
          {maxMakeups <= 0 ? "Trung tâm không cho học bù" : `Đã bù ${used}/${maxMakeups} buổi`}
        </span>
      </div>
      <p className="mb-3 text-[13px] text-muted">
        Buổi bù trừ vào gói này; coach dạy buổi bù nhận phần dạy. Theo Quy định lớp học: tối đa {maxMakeups} buổi bù / khoá, trong {makeupDays} ngày sau buổi cuối của lớp.
      </p>

      <div className="grid gap-4 md:grid-cols-2 *:min-w-0">
        <div>
          <h3 className="h3 mb-1">Buổi đã báo nghỉ</h3>
          {missed.length === 0 && <div className="text-[13px] text-faint">Chưa báo nghỉ buổi nào.</div>}
          {missed.map((s) => {
            const done = mine.some((m) => m.missed_session_id === s.id);
            return (
              <div key={s.id} className="divide-row flex items-center justify-between gap-2 py-2 first:border-t-0">
                <span className="num text-[14px]">{when(s)}{s.seq ? ` · buổi ${s.seq}` : ""}</span>
                <span className={`pill ${done ? "good" : "warn"}`}>{done ? "Đã xếp bù" : "Chưa bù"}</span>
              </div>
            );
          })}
        </div>
        <div>
          <h3 className="h3 mb-1">Lượt học bù</h3>
          {mine.length === 0 && <div className="text-[13px] text-faint">Chưa xếp buổi bù nào.</div>}
          {mine.map((m) => {
            const s = sessionOf(m.session_id);
            const att = attendance.find((a) => a.session_id === m.session_id)?.status;
            return (
              <div key={m.id} className="divide-row flex flex-wrap items-center gap-2 py-2 first:border-t-0">
                <a href={`${base}/lich-day/${m.session_id}`} className="min-w-0 flex-1">
                  <b className="num block text-[14px]">{when(s)}</b>
                  <span className="block truncate text-[13px] text-faint">{s?.kind === "bu" ? "Buổi bù riêng" : (s?.title ?? "Ghép lớp khác")}{m.missed_session_id ? ` · bù buổi ${dmy(vnDate(sessionOf(m.missed_session_id)?.starts_at ?? m.created_at))}` : ""}</span>
                </a>
                {att === "co-mat" ? <span className="pill good">Đã học bù</span> : att === "vang" ? <span className="pill bad">Vắng</span> : att === "bao-nghi" ? <span className="pill warn">Báo nghỉ</span> : <span className="pill n">Sắp tới</span>}
                {canEdit && (!att || att === "bao-nghi") && (
                  <form action={removeMakeup}>
                    <input type="hidden" name="makeup_id" value={m.id} />
                    <button className="btn sm ghost" aria-label="Bỏ lượt học bù">Bỏ</button>
                  </form>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {canEdit && !full && (
        <div className="mt-4 grid gap-3 md:grid-cols-2 *:min-w-0">
          <details className="rounded-[16px] bg-page p-3">
            <summary className="cursor-pointer font-semibold">Ghép vào buổi của lớp khác</summary>
            {upcoming.length === 0 ? (
              <p className="mt-2 text-[13px] text-muted">45 ngày tới chưa có buổi nào của lớp khác. Tạo buổi bù riêng bên cạnh.</p>
            ) : (
              <ActionForm action={addMakeup} className="mt-3 grid gap-3">
                <input type="hidden" name="enrollment_id" value={enrollmentId} />
                <div className="field">
                  <label htmlFor="mk_session">Buổi</label>
                  <select id="mk_session" name="session_id" className="input" required>
                    {upcoming.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                </div>
                <MissedSelect idp="mk" options={missedOptions} defaultValue={missedDefault} />
                <div className="flex justify-end"><Submit pendingText="Đang xếp…">Xếp học bù</Submit></div>
              </ActionForm>
            )}
          </details>
          <details className="rounded-[16px] bg-page p-3">
            <summary className="cursor-pointer font-semibold">Tạo buổi bù riêng</summary>
            <ActionForm action={createMakeupSession} className="mt-3 grid gap-3">
              <input type="hidden" name="enrollment_id" value={enrollmentId} />
              <div className="grid grid-cols-[1fr_110px_90px] gap-2 *:min-w-0">
                <div className="field"><label htmlFor="ms_date">Ngày</label><input id="ms_date" name="date" type="date" className="input" required /></div>
                <div className="field"><label htmlFor="ms_time">Giờ</label><input id="ms_time" name="time" type="time" className="input" required /></div>
                <div className="field"><label htmlFor="ms_min">Phút</label><input id="ms_min" name="minutes" inputMode="numeric" className="input" defaultValue={60} /></div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 *:min-w-0">
                <div className="field">
                  <label htmlFor="ms_teacher">Coach dạy</label>
                  <select id="ms_teacher" name="teacher_id" className="input" defaultValue="">
                    <option value="">Coach chính của lớp</option>
                    {teachers.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="ms_venue">Sân</label>
                  <select id="ms_venue" name="venue_id" className="input" defaultValue="">
                    <option value="">Sân của lớp</option>
                    {venues.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                  </select>
                </div>
              </div>
              <MissedSelect idp="ms" options={missedOptions} defaultValue={missedDefault} />
              <div className="flex justify-end"><Submit pendingText="Đang tạo…">Tạo buổi bù</Submit></div>
            </ActionForm>
          </details>
        </div>
      )}
    </section>
  );
}

function MissedSelect({ idp, options, defaultValue }: { idp: string; options: Option[]; defaultValue: string }) {
  if (!options.length) return null;
  return (
    <div className="field">
      <label htmlFor={`${idp}_missed`}>Bù cho buổi nghỉ</label>
      <select id={`${idp}_missed`} name="missed_session_id" className="input" defaultValue={defaultValue}>
        <option value="">Không chọn</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </div>
  );
}
