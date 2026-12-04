import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHead } from "@/components/admin-shell";
import { Icon } from "@/components/icon";
import { addCoachBlock, addCoachHours, deleteCoachBlock, deleteCoachHour } from "@/app/quan-ly/_actions/coach-hours";
import { can, requirePerm } from "@/lib/auth";
import { DAY_END, DAY_START, lockedSpans, minText, toMin } from "@/lib/coach-hours";
import { getCoachHours } from "@/lib/coach-hours-data";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import { addDays, dayLabel, vnDate, WEEKDAY_LONG, WEEKDAY_SHORT, weekStart } from "@/lib/time";

export const metadata = { title: "Khung giờ dạy" };

const SLOTS = (DAY_END - DAY_START) / 30;
const at = (m: number) => `calc(${(m - DAY_START) / 30} * var(--slot))`;
const span = (a: number, b: number) => `calc(${(b - a) / 30} * var(--slot))`;
/** Giờ theo bước 30 phút (5:00–24:00), dạng 24 giờ — tránh ô giờ của trình duyệt hiện SA / CH. */
const TIMES = Array.from({ length: SLOTS + 1 }, (_, i) => minText(DAY_START + i * 30)).map((t) => (t === "24:00" ? "23:59" : t));

function TimeSelect({ id, name, label, value }: { id: string; name: string; label: string; value: string }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} className="input" defaultValue={value}>
        {TIMES.map((t) => (
          <option key={t} value={t}>
            {t === "23:59" ? "24:00" : t}
          </option>
        ))}
      </select>
    </div>
  );
}

/**
 * Khung giờ dạy (04/12/2026, chủ sản phẩm): coach khai báo giờ nhận dạy hằng tuần + khoá lịch theo ngày (nghỉ, bận).
 * Ngoài khung giờ dạy và ngày khoá là ô xám trên Lịch dạy; Tạo khoá học chỉ cho chọn coach trống ở mọi buổi.
 * Khu Coach: của mình. Khu Quản lý: chọn coach để xem / sửa (Quản lý đào tạo).
 */
export default async function KhungGioPage({ searchParams }: { searchParams: Promise<{ coach?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("lich-cua-toi");
  const Z = session.base;
  const manage = can(session, "lich-trung-tam");
  const today = vnDate();
  let coaches: { id: string; name: string }[] = [];
  if (manage) {
    const t = await teachingFor(session);
    coaches = withRole(peopleOf(await t.members()), "coach", "chu");
  }
  const who = manage && sp.coach && coaches.some((c) => c.id === sp.coach) ? sp.coach : session.userId;
  const whoName = who === session.userId ? null : coaches.find((c) => c.id === who)?.name;
  const { ok, hours, blocks } = await getCoachHours(session.coach.id, { userId: who, fromDay: today });
  const sched = { hours: hours.map((h) => ({ weekday: h.weekday, start: h.start_time, end: h.end_time })), blocks: [] };
  const ws = weekStart(today);
  const total = hours.reduce((n, h) => n + toMin(h.end_time) - toMin(h.start_time), 0);

  return (
    <>
      <PageHead
        icon="clock"
        color="cyan"
        title={whoName ? `Khung giờ dạy · ${whoName}` : "Khung giờ dạy"}
        sub={hours.length ? `${String(Math.round((total / 60) * 10) / 10).replace(".", ",")} giờ nhận dạy mỗi tuần · ngoài khung là khoá lịch` : "Chưa khai báo — đang coi như trống cả ngày"}
      >
        {manage && (
          <Link href={`${Z}/lich-day`} className="btn">
            <Icon name="cal" /> Lịch dạy
          </Link>
        )}
      </PageHead>

      {!ok && (
        <p className="mb-4 rounded-[12px] bg-[var(--color-warnbg)] px-3 py-2 text-[13.5px]">
          Database chưa có khung giờ dạy — cần chạy migration <code>20270103000000_coach_hours.sql</code> trước khi khai báo.
        </p>
      )}

      {manage && coaches.length > 0 && (
        <form className="mb-4 flex flex-wrap items-center gap-2">
          <label htmlFor="kg_coach" className="text-[13.5px] text-muted">
            Coach
          </label>
          <select id="kg_coach" name="coach" defaultValue={who} className="input !h-10 !w-auto">
            {coaches.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.id === session.userId ? " (tôi)" : ""}
              </option>
            ))}
          </select>
          <button className="btn sm navy">Xem</button>
        </form>
      )}

      <section className="card mb-4">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="h2 !mb-1">Giờ nhận dạy hằng tuần</h2>
            <p className="sub">{hours.length ? "Ô viền xanh là giờ nhận dạy; phần xám là khoá lịch, thứ không có ô nào là nghỉ cả ngày." : "Chưa khai báo khung nào — Lịch dạy đang coi như trống cả ngày."}</p>
          </div>
          <div className="tl-legend">
            <span><i style={{ background: "color-mix(in oklab, var(--color-navy) 9%, var(--color-card))", borderColor: "var(--color-navy)" }} />Nhận dạy</span>
            <span><i style={{ background: "var(--color-lock)", borderColor: "transparent" }} />Khoá lịch</span>
          </div>
        </div>
        <div className="tl wk card !p-0 !shadow-none">
          <div className="tl-scroll">
            <div className="tl-grid" style={{ ["--n" as string]: SLOTS }}>
              <div className="tl-head">
                <div className="tl-name">Thứ</div>
                <div className="tl-ticks" aria-hidden>
                  {Array.from({ length: (DAY_END - DAY_START) / 60 - 1 }, (_, i) => DAY_START + (i + 1) * 60).map((m) => (
                    <span key={m} style={{ left: at(m) }}>
                      {m / 60}h
                    </span>
                  ))}
                </div>
              </div>
              {WEEKDAY_LONG.map((label, i) => {
                const rows = hours.filter((h) => h.weekday === i + 1);
                const locked = hours.length ? lockedSpans(sched, addDays(ws, i)) : [];
                return (
                  <div key={label} className="tl-row">
                    <div className="tl-name">
                      <b className="text-[13.5px] font-semibold">
                        <span className="hide-m">{label}</span>
                        <span className="only-m">{WEEKDAY_SHORT[i]}</span>
                      </b>
                    </div>
                    <div className="tl-track">
                      {locked.map(([a, b]) => (
                        <i key={a} className="tl-lock" style={{ left: at(a), width: span(a, b) }} />
                      ))}
                      {rows.map((h) => {
                        const a = toMin(h.start_time);
                        const b = toMin(h.end_time);
                        return (
                          <form key={h.id} action={deleteCoachHour} className="tl-open" style={{ left: at(a), width: span(a, b) }} title={`${label} ${h.start_time}–${h.end_time}`}>
                            <input type="hidden" name="id" value={h.id} />
                            <input type="hidden" name="user_id" value={who} />
                            <span className="min-w-0 truncate">
                              {h.start_time}–{h.end_time}
                            </span>
                            <button aria-label={`Xoá khung ${label} ${h.start_time}–${h.end_time}`}>
                              <Icon name="x" size={13} />
                            </button>
                          </form>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <ActionForm action={addCoachHours} resetOnOk className="mt-4 grid grid-cols-2 items-end gap-3 rounded-[16px] bg-[var(--color-soft)] p-4 md:grid-cols-[1fr_auto_auto_auto]">
          <input type="hidden" name="user_id" value={who} />
          <fieldset className="field col-span-2 md:col-span-1">
            <legend className="mb-1.5 text-[13px] font-medium text-muted">Thêm khung nhận dạy cho các thứ</legend>
            <div className="flex flex-wrap gap-1.5">
              {WEEKDAY_SHORT.map((w, i) => (
                <label key={w} className="chip has-[:checked]:border-transparent has-[:checked]:bg-[var(--color-navy)] has-[:checked]:text-[var(--color-on)]">
                  <input type="checkbox" name="weekday" value={i + 1} className="sr-only" />
                  {w}
                </label>
              ))}
            </div>
          </fieldset>
          <TimeSelect id="kg_s" name="start_time" label="Từ" value="17:00" />
          <TimeSelect id="kg_e" name="end_time" label="Đến" value="21:00" />
          <Submit className="btn primary col-span-2 md:col-span-1">
            <Icon name="plus" /> Thêm
          </Submit>
        </ActionForm>
      </section>

      <section className="card">
        <h2 className="h2 !mb-1">Khoá lịch theo ngày</h2>
        <p className="sub mb-3">Ngày nghỉ, bận việc riêng — cả ngày hoặc một khoảng giờ. Hiện ô xám trên Lịch dạy ngày đó.</p>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="grid content-start gap-2">
            {blocks.length === 0 && <span className="rounded-[12px] border border-dashed border-[var(--color-line)] px-3 py-4 text-center text-[13.5px] text-faint">Chưa khoá ngày nào sắp tới.</span>}
            {blocks.map((b) => (
              <form key={b.id} action={deleteCoachBlock} className="flex items-center gap-3 rounded-[12px] border border-[var(--color-line)] px-3 py-2.5">
                <input type="hidden" name="id" value={b.id} />
                <input type="hidden" name="user_id" value={who} />
                <span className="grid size-11 flex-none place-items-center rounded-[10px] bg-[var(--color-lock)] text-center leading-tight">
                  <b className="num text-[15px]">{b.day.slice(8, 10)}</b>
                  <small className="text-[10.5px]">Th{Number(b.day.slice(5, 7))}</small>
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[14px] font-semibold">
                    {dayLabel(b.day)} · {b.start_time && b.end_time ? `${b.start_time}–${b.end_time}` : "Cả ngày"}
                  </b>
                  {b.note && <small className="block truncate text-[12.5px] text-muted">{b.note}</small>}
                </span>
                <button className="btn sm ghost" aria-label={`Bỏ khoá lịch ${dayLabel(b.day)}`}>
                  Bỏ khoá
                </button>
              </form>
            ))}
          </div>
          <ActionForm action={addCoachBlock} resetOnOk className="grid grid-cols-2 items-end gap-3 rounded-[16px] bg-[var(--color-soft)] p-4">
            <input type="hidden" name="user_id" value={who} />
            <div className="field">
              <label htmlFor="kb_d">Ngày</label>
              <input id="kb_d" name="day" type="date" required className="input" min={today} defaultValue={today} />
            </div>
            <label className="flex h-[var(--h-input)] items-center gap-2 text-[14px]">
              <input type="checkbox" name="whole" /> Nghỉ cả ngày
            </label>
            <TimeSelect id="kb_s" name="start_time" label="Từ" value="17:00" />
            <TimeSelect id="kb_e" name="end_time" label="Đến" value="19:00" />
            <div className="field col-span-2">
              <label htmlFor="kb_n">Ghi chú</label>
              <input id="kb_n" name="note" className="input" maxLength={120} placeholder="Ví dụ: đi thi đấu" />
            </div>
            <Submit className="btn primary col-span-2">Khoá lịch</Submit>
          </ActionForm>
        </div>
      </section>
    </>
  );
}
