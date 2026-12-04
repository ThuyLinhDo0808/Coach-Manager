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

const pct = (m: number) => `${((m - DAY_START) / (DAY_END - DAY_START)) * 100}%`;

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

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <section className="card">
          <h2 className="h2">Giờ nhận dạy hằng tuần</h2>
          <p className="sub mb-3">Ngoài các khung này là khoá lịch (ô xám trên Lịch dạy); thứ không có khung nào là nghỉ cả ngày.</p>
          <div className="grid gap-2.5">
            {WEEKDAY_LONG.map((label, i) => {
              const rows = hours.filter((h) => h.weekday === i + 1);
              const locked = hours.length ? lockedSpans(sched, addDays(ws, i)) : [];
              return (
                <div key={label} className="grid items-center gap-2 md:grid-cols-[84px_1fr]">
                  <b className="text-[14px] font-semibold">{label}</b>
                  <div className="min-w-0">
                    <div className="relative mb-1.5 h-3 overflow-hidden rounded-full border border-[var(--color-line)] bg-card" aria-hidden>
                      {locked.map(([a, b]) => (
                        <i key={a} className="absolute inset-y-0 bg-[var(--color-lock)]" style={{ left: pct(a), width: `calc(${pct(b)} - ${pct(a)})` }} />
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {rows.length === 0 && <span className="text-[13px] text-faint">{hours.length ? "Nghỉ" : "—"}</span>}
                      {rows.map((h) => (
                        <form key={h.id} action={deleteCoachHour} className="chip" style={{ cursor: "default", paddingRight: 6, height: 32 }}>
                          <input type="hidden" name="id" value={h.id} />
                          <input type="hidden" name="user_id" value={who} />
                          <span className="num">
                            {h.start_time}–{h.end_time}
                          </span>
                          <button className="grid size-6 place-items-center rounded-full hover:bg-[var(--color-hover)]" aria-label={`Xoá khung ${label} ${h.start_time}–${h.end_time}`}>
                            <Icon name="x" size={13} />
                          </button>
                        </form>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <ActionForm action={addCoachHours} resetOnOk className="divide-row mt-4 grid gap-3 pt-4">
            <input type="hidden" name="user_id" value={who} />
            <fieldset className="field">
              <legend className="mb-1.5 text-[13px] font-medium text-muted">Thêm khung giờ cho các thứ</legend>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_SHORT.map((w, i) => (
                  <label key={w} className="chip has-[:checked]:border-transparent has-[:checked]:bg-[var(--color-navy)] has-[:checked]:text-[var(--color-on)]">
                    <input type="checkbox" name="weekday" value={i + 1} className="sr-only" />
                    {w}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 items-end gap-3 md:grid-cols-[1fr_1fr_auto]">
              <div className="field">
                <label htmlFor="kg_s">Từ</label>
                <input id="kg_s" name="start_time" type="time" required className="input" defaultValue="17:00" step={1800} />
              </div>
              <div className="field">
                <label htmlFor="kg_e">Đến</label>
                <input id="kg_e" name="end_time" type="time" required className="input" defaultValue="21:00" step={1800} />
              </div>
              <Submit className="btn primary col-span-2 md:col-span-1">
                <Icon name="plus" /> Thêm khung giờ
              </Submit>
            </div>
          </ActionForm>
        </section>

        <section className="card">
          <h2 className="h2">Khoá lịch theo ngày</h2>
          <p className="sub mb-3">Ngày nghỉ, bận việc riêng — cả ngày hoặc một khoảng giờ.</p>
          <div className="grid gap-1.5">
            {blocks.length === 0 && <span className="text-[13.5px] text-faint">Chưa khoá ngày nào sắp tới.</span>}
            {blocks.map((b) => (
              <form key={b.id} action={deleteCoachBlock} className="flex items-center gap-2 rounded-[12px] bg-[var(--color-soft)] px-3 py-2">
                <input type="hidden" name="id" value={b.id} />
                <input type="hidden" name="user_id" value={who} />
                <span className="min-w-0 flex-1">
                  <b className="block text-[14px] font-semibold">
                    {dayLabel(b.day)} · {b.start_time && b.end_time ? `${b.start_time}–${b.end_time}` : "Cả ngày"}
                  </b>
                  {b.note && <small className="block truncate text-[12.5px] text-muted">{b.note}</small>}
                </span>
                <button className="grid size-8 flex-none place-items-center rounded-full hover:bg-[var(--color-hover)]" aria-label={`Bỏ khoá lịch ${dayLabel(b.day)}`}>
                  <Icon name="x" size={14} />
                </button>
              </form>
            ))}
          </div>
          <ActionForm action={addCoachBlock} resetOnOk className="divide-row mt-4 grid grid-cols-2 items-end gap-3 pt-4">
            <input type="hidden" name="user_id" value={who} />
            <div className="field col-span-2">
              <label htmlFor="kb_d">Ngày</label>
              <input id="kb_d" name="day" type="date" required className="input" min={today} defaultValue={today} />
            </div>
            <label className="col-span-2 flex items-center gap-2 text-[14px]">
              <input type="checkbox" name="whole" /> Cả ngày
            </label>
            <div className="field">
              <label htmlFor="kb_s">Từ</label>
              <input id="kb_s" name="start_time" type="time" className="input" defaultValue={minText(17 * 60)} step={1800} />
            </div>
            <div className="field">
              <label htmlFor="kb_e">Đến</label>
              <input id="kb_e" name="end_time" type="time" className="input" defaultValue={minText(19 * 60)} step={1800} />
            </div>
            <div className="field col-span-2">
              <label htmlFor="kb_n">Ghi chú</label>
              <input id="kb_n" name="note" className="input" maxLength={120} placeholder="Ví dụ: đi thi đấu" />
            </div>
            <Submit className="btn primary col-span-2">
              <Icon name="clock" /> Khoá lịch
            </Submit>
          </ActionForm>
        </section>
      </div>
    </>
  );
}
