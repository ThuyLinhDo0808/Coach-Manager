"use client";

import Link from "next/link";
import { PlanPicker } from "@/components/plan-picker";
import { planGroups, type PlanChoices } from "@/lib/plan-options";
import { useActionState, useMemo, useState } from "react";
import { createClass } from "@/app/quan-ly/_actions/teaching";
import { ClassStudents, type PickedStudent, type PickStudent } from "@/components/class-students";
import { courtShare, DURATIONS, durationLabel, findTeachPrice, serviceLabel, SERVICES, sessionPrice, tuition, type Offer, type ServiceKey, type ServicePrices, type TeachPrice } from "@/lib/teach-price";
import { classCode, FORMATS, GHEP_PROGRAM, NEW_CLASS_KINDS, PROGRAMS } from "@/lib/teaching";
import type { PriceRule } from "@/lib/venue-price";
import { freeForAll, type CoachSchedule } from "@/lib/coach-hours";
import { addDays, dmy, vnDate, WEEKDAY_LONG, WEEKDAY_SHORT, weekdayOf } from "@/lib/time";

type Person = { id: string; name: string };
type Row = { date: string; start: string; end: string };
type Venue = { id: string; name: string; rules: PriceRule[] };

const dong = (n: number) => `${new Intl.NumberFormat("vi-VN").format(n)} đ`;
const money = (s: string) => (s ? new Intl.NumberFormat("vi-VN").format(Number(s)) : "");
/** "18:00" + 90 phút → "19:30" (không vượt 23:59). */
function plusMinutes(t: string, m: number): string {
  if (!/^\d{2}:\d{2}$/.test(t)) return t;
  const total = Math.min(23 * 60 + 59, Number(t.slice(0, 2)) * 60 + Number(t.slice(3)) + m);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

const monthKey = (d: string) => d.slice(0, 7);
const monthTitle = (m: string) => `Tháng ${Number(m.slice(5))} năm ${m.slice(0, 4)}`;
const nextMonth = (m: string) => {
  const [y, mo] = m.split("-").map(Number);
  return mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
};

/** Lịch một tháng (T2 → CN) để bấm chọn / bỏ ngày học. */
function MonthPicker({ month, picked, from, to, onToggle }: { month: string; picked: Set<string>; from: string; to: string; onToggle: (d: string) => void }) {
  const first = `${month}-01`;
  const lead = weekdayOf(first) - 1;
  const days: string[] = [];
  for (let d = first; monthKey(d) === month; d = addDays(d, 1)) days.push(d);
  const today = vnDate();
  return (
    <div className="calpick">
      <b className="mb-1.5 block text-[13.5px] font-semibold">{monthTitle(month)}</b>
      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAY_SHORT.map((w) => (
          <span key={w} className="text-[11.5px] text-faint">
            {w}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <span key={`x${i}`} />
        ))}
        {days.map((d) => {
          const out = d < from || d > to;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onToggle(d)}
              className={`${picked.has(d) ? "on" : ""} ${out ? "out" : ""} ${d === today ? "today" : ""}`}
              aria-pressed={picked.has(d)}
              aria-label={`${WEEKDAY_LONG[weekdayOf(d) - 1]} ${dmy(d, true)}`}
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Tạo khoá học (02/12/2026): lớp tạo SAU khi đã chốt với học viên (đủ người theo hình thức học, đã thống nhất lịch với sân),
 * nên form bắt buộc đủ thông tin: khoá học, hình thức, sân, thời lượng, số buổi, học phí, coach và từng buổi học.
 * Học phí tự điền theo Chi phí đào tạo (giá 1 giờ theo khoá học × hình thức, nhân thời lượng buổi); ưu đãi giảm % hoặc tặng thêm buổi
 * (buổi tặng: coach dạy miễn phí, học viên chỉ trả tiền sân). Tick “Bao gồm tiền sân” để cộng tiền sân vào tổng.
 */
/** Giáo án khớp ô Khoá học theo tên khoá học (form chọn khoá học bằng tên chương trình). */
function classPlanGroups(plans: PlanChoices, coaches: Person[], courses: { id: string; title: string }[]) {
  const programOf = (courseId: string) => {
    const t = courses.find((c) => c.id === courseId)?.title.trim().toLowerCase();
    return PROGRAMS.find((p) => p.toLowerCase() === t) ?? null;
  };
  return planGroups(plans, coaches, programOf);
}

export function ClassForm({
  venues,
  coaches,
  assistants,
  meId,
  nextNo,
  prices,
  services,
  students = [],
  closers = [],
  plans,
  courses = [],
  schedules,
}: {
  venues: Venue[];
  coaches: Person[];
  assistants: Person[];
  meId: string;
  /** Số thứ tự kế tiếp theo "Khoá học|Hình thức". */
  nextNo: Record<string, number>;
  prices: TeachPrice[];
  services: ServicePrices;
  /** Học viên có sẵn để xếp vào khoá; người chốt (sale / quản lý). */
  students?: PickStudent[];
  closers?: Person[];
  /** Giáo án chọn được (04/12/2026): giáo án trung tâm theo khoá học + giáo án riêng của coach dạy chính. */
  plans?: PlanChoices;
  courses?: { id: string; title: string }[];
  /** Lịch từng coach (khung giờ dạy, khoá lịch, buổi đang dạy) — chỉ cho chọn coach trống ở mọi buổi (04/12/2026). */
  schedules?: CoachSchedule[];
}) {
  const [state, action, pending] = useActionState(createClass, null);
  const [roster, setRoster] = useState<PickedStudent[]>([]);
  const [kind, setKind] = useState<string>("lop");
  const [program, setProgram] = useState<string>(PROGRAMS[0]);
  const [format, setFormat] = useState<string>("1:1");
  const [no, setNo] = useState<number | null>(null);
  const autoNo = nextNo[`${program}|${format}`] ?? 1;
  const codeNo = no ?? autoNo;
  const fmt = FORMATS.find((f) => f.value === format)!;
  const [venueId, setVenueId] = useState("");
  const [coachId, setCoachId] = useState(coaches.some((c) => c.id === meId) ? meId : "");
  const [minutes, setMinutes] = useState(90);
  const [target, setTarget] = useState("10");
  // Học phí / buổi: null = theo Chi phí đào tạo; chuỗi = nhập tay.
  const [ownPrice, setOwnPrice] = useState<string | null>(null);
  const [offerKind, setOfferKind] = useState<Offer["kind"]>("none");
  const [pctMode, setPctMode] = useState<"10" | "khac">("10");
  const [pctOther, setPctOther] = useState("");
  const [freeCount, setFreeCount] = useState("1");
  const [withCourt, setWithCourt] = useState(false);
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [from, setFrom] = useState(vnDate());
  const [to, setTo] = useState(addDays(vnDate(), 59));
  const [defStart, setDefStart] = useState("18:00");
  const [rows, setRows] = useState<Row[]>([]);

  const table = findTeachPrice(prices, program, format);
  const perSession = ownPrice != null ? ownPrice : table ? String(sessionPrice(table.price, minutes)) : "";
  const included = table?.includes ?? [];
  const courtIncluded = program === GHEP_PROGRAM || included.includes("court");
  // Dịch vụ khoá học chưa gồm mà học viên muốn dùng: báo giá thêm theo Chi phí dịch vụ (trừ tiền sân, tính riêng bên dưới).
  const extraOptions = SERVICES.filter((x) => x.key !== "court" && !included.includes(x.key) && services[x.key] != null);
  const [extras, setExtras] = useState<ServiceKey[]>([]);
  const paid = kind === "buoi-le" ? Math.max(1, Number(target) || 1) : Number(target) || 0;
  const pct = pctMode === "10" ? 10 : Number(pctOther.replace(",", ".")) || 0;
  const offer: Offer =
    offerKind === "pct" ? { kind: "pct", pct } : offerKind === "free" ? { kind: "free", sessions: Number(freeCount) || 0 } : { kind: "none" };
  const fee = tuition(Number(perSession) || 0, paid, offer);
  const want = paid + fee.freeSessions;
  const venue = venues.find((v) => v.id === venueId);

  const fill = (days: number[], a = from, b = to, n = want) => {
    if (!days.length) return;
    const out: Row[] = [];
    for (let d = a; d <= b && out.length < n; d = addDays(d, 1)) if (days.includes(weekdayOf(d))) out.push({ date: d, start: defStart, end: plusMinutes(defStart, minutes) });
    setRows(out);
  };
  const toggleWeekday = (d: number) => {
    const next = weekdays.includes(d) ? weekdays.filter((x) => x !== d) : [...weekdays, d].sort();
    setWeekdays(next);
    if (next.length) fill(next);
  };
  const refill = () => weekdays.length && fill(weekdays);
  // Coach trống ở mọi buổi đã chọn (khung giờ dạy, khoá lịch, không trùng buổi đang dạy); coach bận bị ẩn khỏi ô chọn.
  const freeCoaches = useMemo(() => {
    if (!schedules || rows.length === 0) return coaches;
    return coaches.filter((c) => {
      const s = schedules.find((x) => x.id === c.id);
      return !s || freeForAll(s, rows);
    });
  }, [coaches, schedules, rows]);
  const hiddenCoaches = coaches.filter((c) => !freeCoaches.includes(c));
  const coachValue = freeCoaches.some((c) => c.id === coachId) ? coachId : "";
  const sorted = useMemo(() => [...rows].sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1)), [rows]);
  const picked = useMemo(() => new Set(rows.map((r) => r.date)), [rows]);
  const toggleDay = (d: string) =>
    setRows(picked.has(d) ? rows.filter((r) => r.date !== d) : [...rows, { date: d, start: defStart, end: plusMinutes(defStart, minutes) }]);
  const patch = (i: number, p: Partial<Row>) => {
    const target = sorted[i];
    setRows(rows.map((r) => (r === target ? { ...r, ...p } : r)));
  };
  const months = useMemo(() => {
    const out: string[] = [];
    const end = monthKey(to < from ? from : to);
    for (let m = monthKey(from); out.length < 4; m = nextMonth(m)) {
      out.push(m);
      if (m >= end) break;
    }
    return out;
  }, [from, to]);
  const days = [...new Set(sorted.map((r) => weekdayOf(r.date)))].sort();
  const scheduleText = days.length ? days.map((d) => WEEKDAY_SHORT[d - 1]).join(", ") : "";
  const badTime = sorted.some((r) => !r.start || !r.end || r.end <= r.start);
  // Buổi tặng là các buổi cuối (sau đủ số buổi tính phí).
  const isFree = (i: number) => i >= paid;
  const court = venue ? courtShare(venue.rules, sorted, fmt.max ?? 1) : null;
  const addCourt = !courtIncluded && withCourt && court != null;
  const chosen = extras.filter((k) => extraOptions.some((x) => x.key === k));
  const serviceFee = chosen.reduce((n, k) => n + (services[k] ?? 0) * sorted.length, 0);
  const grand = fee.total + (addCourt ? court! : 0) + serviceFee;

  // Thiếu gì thì không cho tạo.
  const missing: string[] = [];
  if (!venueId) missing.push("sân");
  if (!coachValue) missing.push("coach dạy chính");
  if (paid < 1) missing.push("số buổi");
  if (!(Number(perSession) > 0)) missing.push("học phí / buổi");
  if (offerKind === "pct" && !(pct > 0 && pct <= 100)) missing.push("% giảm (1–100)");
  if (offerKind === "free" && !(fee.freeSessions >= 1)) missing.push("số buổi tặng");
  if (sorted.length !== want) missing.push(`lịch đủ ${want} buổi (đang có ${sorted.length})`);
  if (badTime) missing.push("giờ kết thúc sau giờ bắt đầu ở mọi buổi");

  return (
    <form action={action} className="card mb-4 grid gap-4" aria-label="Tạo khoá học">
      <div className="seg w-fit">
        {NEW_CLASS_KINDS.map((k) => (
          <button key={k.value} type="button" className={kind === k.value ? "on" : ""} onClick={() => (setKind(k.value), k.value === "buoi-le" && setTarget("1"))}>
            {k.label}
          </button>
        ))}
      </div>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="schedule_text" value={scheduleText} />
      <input type="hidden" name="sessions_json" value={JSON.stringify(sorted.map((r, i) => ({ ...r, free: isFree(i) })))} />
      <input type="hidden" name="price_per_session" value={fee.perSession} />
      <input type="hidden" name="paid_sessions" value={paid} />
      <input type="hidden" name="discount_pct" value={offerKind === "pct" ? pct : 0} />
      <input type="hidden" name="free_sessions" value={fee.freeSessions} />
      <input type="hidden" name="price" value={fee.total} />
      <input type="hidden" name="include_court" value={courtIncluded || addCourt ? "on" : ""} />
      <input type="hidden" name="court_fee" value={addCourt ? court! : ""} />
      <input type="hidden" name="services" value={JSON.stringify(chosen)} />
      <input type="hidden" name="service_fee" value={serviceFee || ""} />

      <div className="grid gap-3.5 md:grid-cols-4">
        <div className="field">
          <label htmlFor="c_program">Chương trình học</label>
          <select id="c_program" name="program" className="input" value={program} onChange={(e) => (setProgram(e.target.value), setNo(null), setOwnPrice(null))}>
            {PROGRAMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="c_format">Hình thức học</label>
          <select id="c_format" name="format" className="input" value={format} onChange={(e) => (setFormat(e.target.value), setNo(null), setOwnPrice(null))}>
            {FORMATS.map((f) => (
              <option key={f.value} value={f.value}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="c_no">Số thứ tự khoá</label>
          <input
            id="c_no"
            name="code_no"
            inputMode="numeric"
            className="input"
            value={codeNo}
            onChange={(e) => setNo(Math.max(1, Math.min(999, Number(e.target.value.replace(/\D/g, "")) || 1)))}
          />
          <span className="text-[12px] text-faint">Tự điền số kế tiếp ({`K${String(autoNo).padStart(2, "0")}`}), sửa được.</span>
        </div>
        <div className="field">
          <label htmlFor="c_code">Mã lớp</label>
          <input id="c_code" className="input font-semibold" value={classCode(program, format, codeNo)} readOnly aria-readonly />
        </div>
      </div>

      <div className="grid gap-3.5 md:grid-cols-4">
        <div className="field">
          <label htmlFor="c_venue">Sân *</label>
          <select id="c_venue" name="venue_id" className="input" value={venueId} onChange={(e) => setVenueId(e.target.value)}>
            <option value="">Chọn sân</option>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="c_min">Thời lượng / buổi</label>
          <select
            id="c_min"
            name="minutes"
            className="input"
            value={minutes}
            onChange={(e) => {
              const m = Number(e.target.value);
              setMinutes(m);
              setOwnPrice(null);
              setRows(rows.map((r) => ({ ...r, end: plusMinutes(r.start, m) })));
            }}
          >
            {DURATIONS.map((m) => (
              <option key={m} value={m}>
                {durationLabel(m)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="c_target">Số buổi (tính học phí) *</label>
          <input
            id="c_target"
            inputMode="numeric"
            className="input"
            value={target}
            onChange={(e) => setTarget(e.target.value.replace(/\D/g, "").slice(0, 3))}
            onBlur={refill}
          />
        </div>
        <div className="field">
          <label htmlFor="c_coach">Coach dạy chính *</label>
          <select id="c_coach" name="main_coach_id" className="input" value={coachValue} onChange={(e) => setCoachId(e.target.value)}>
            <option value="">{freeCoaches.length ? "Chọn coach" : "Không có coach trống"}</option>
            {freeCoaches.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          {schedules && rows.length > 0 && (
            <span className="text-[12px] text-faint">
              {hiddenCoaches.length
                ? `Chỉ hiện coach trống cả ${rows.length} buổi · đang ẩn ${hiddenCoaches.length} coach bận / khoá lịch (${hiddenCoaches.map((c) => c.name).join(", ")})`
                : `Mọi coach đều trống cả ${rows.length} buổi`}
            </span>
          )}
        </div>
      </div>
      <div className="grid gap-3.5 md:grid-cols-4">
        <div className="field">
          <label htmlFor="c_tg">Trợ giảng</label>
          <select id="c_tg" name="assistant_id" className="input" defaultValue="">
            <option value="">Không có</option>
            {assistants.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        {plans && (
          <div className="field md:col-span-3">
            <label htmlFor="c_plan">Giáo án</label>
            <PlanPicker
              id="c_plan"
              name="plan"
              defaultValue=""
              groups={classPlanGroups(plans, coaches, courses)}
              need={{ course: program, minutes, sessions: paid }}
              needLabel={`${program} · ${durationLabel(minutes)} · ${paid} buổi`}
              createHref="/quan-ly/giao-an"
              hint="Chỉ hiện giáo án đúng khoá học, thời lượng và số buổi của khoá: giáo án trung tâm và giáo án riêng của coach dạy chính. Coach không dạy theo giáo án thì chọn Giáo án cá nhân hoá."
            />
          </div>
        )}
      </div>

      <section className="grid gap-3 rounded-[16px] bg-[var(--color-soft)] p-4" aria-label="Học phí">
        <b className="font-semibold">Học phí (mỗi học viên)</b>
        <div className="grid gap-3.5 md:grid-cols-3">
          <div className="field">
            <label htmlFor="c_pps">Học phí theo buổi (đ) *</label>
            <input
              id="c_pps"
              inputMode="numeric"
              className="input num"
              value={money(perSession)}
              onChange={(e) => setOwnPrice(e.target.value.replace(/\D/g, "").slice(0, 9))}
              placeholder="0"
            />
            <span className="text-[12px] text-faint">
              {ownPrice != null
                ? "Đã sửa tay."
                : table
                  ? `Theo Chi phí đào tạo: ${new Intl.NumberFormat("vi-VN").format(table.price)} đ/giờ × ${durationLabel(minutes)}.`
                  : "Chưa có trong Chi phí đào tạo cho khoá học và hình thức này, nhập tay."}
            </span>
          </div>
          <div className="field">
            <label htmlFor="c_course">Học phí theo khoá (đ)</label>
            <input id="c_course" className="input num" value={fee.course ? money(String(fee.course)) : ""} readOnly aria-readonly placeholder="—" />
            <span className="text-[12px] text-faint">
              {fee.perSession ? `${money(String(fee.perSession))} × ${paid} buổi` : "Học phí buổi × số buổi"}
            </span>
          </div>
          <div className="field">
            <span className="label">Ưu đãi</span>
            <div className="seg w-full *:flex-1 *:!px-2.5">
              {(
                [
                  ["none", "Không"],
                  ["pct", "Giảm % học phí"],
                  ["free", "Tặng thêm buổi"],
                ] as const
              ).map(([v, l]) => (
                <button key={v} type="button" className={offerKind === v ? "on" : ""} onClick={() => setOfferKind(v)}>
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
        {offerKind === "pct" && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={`chip ${pctMode === "10" ? "on" : ""}`} onClick={() => setPctMode("10")} aria-pressed={pctMode === "10"}>
              Giảm 10% học phí
            </button>
            <button type="button" className={`chip ${pctMode === "khac" ? "on" : ""}`} onClick={() => setPctMode("khac")} aria-pressed={pctMode === "khac"}>
              Khác
            </button>
            {pctMode === "khac" && (
              <label className="flex items-center gap-2">
                <input
                  inputMode="decimal"
                  className="input num !h-10 !w-[90px] text-right"
                  value={pctOther}
                  onChange={(e) => setPctOther(e.target.value.replace(/[^\d.,]/g, "").slice(0, 5))}
                  placeholder="15"
                  aria-label="Phần trăm giảm"
                  autoFocus
                />
                %
              </label>
            )}
          </div>
        )}
        {offerKind === "free" && (
          <div className="field max-w-[320px]">
            <label htmlFor="c_free">Số buổi tặng</label>
            <input
              id="c_free"
              inputMode="numeric"
              className="input"
              value={freeCount}
              onChange={(e) => setFreeCount(e.target.value.replace(/\D/g, "").slice(0, 2))}
              onBlur={refill}
            />
            <span className="text-[12px] text-faint">Buổi tặng: coach dạy miễn phí (không tính học phí, không chia tiền), học viên chỉ trả tiền sân.</span>
          </div>
        )}
        <div className="grid gap-1.5 rounded-[14px] bg-card p-3.5 text-[14px]">
          <div className="flex justify-between gap-3">
            <span className="text-muted">Học phí khoá ({paid} buổi)</span>
            <span className="num">{fee.course ? dong(fee.course) : "—"}</span>
          </div>
          {fee.discount > 0 && (
            <div className="flex justify-between gap-3">
              <span className="text-muted">Giảm {pct}%</span>
              <span className="num">−{dong(fee.discount)}</span>
            </div>
          )}
          {fee.freeSessions > 0 && (
            <div className="flex justify-between gap-3">
              <span className="text-muted">Tặng thêm {fee.freeSessions} buổi</span>
              <span className="num">0 đ</span>
            </div>
          )}
          {addCourt && (
            <div className="flex justify-between gap-3">
              <span className="text-muted">Tiền sân ({sorted.length} buổi{fmt.max && fmt.max > 1 ? `, chia ${fmt.max} học viên` : ""})</span>
              <span className="num">{dong(court!)}</span>
            </div>
          )}
          {chosen.map((k) => (
            <div key={k} className="flex justify-between gap-3">
              <span className="text-muted">
                {serviceLabel(k)} ({sorted.length} buổi × {dong(services[k] ?? 0)})
              </span>
              <span className="num">{dong((services[k] ?? 0) * sorted.length)}</span>
            </div>
          ))}
          <div className="flex justify-between gap-3 border-t border-[var(--color-line)] pt-2 text-[15px] font-semibold">
            <span>Tổng học phí</span>
            <span className="num">{grand ? dong(grand) : "—"}</span>
          </div>
          <label className="mt-1 flex items-start gap-2 text-[13px] font-semibold">
            <input
              type="checkbox"
              className="mt-0.5 size-4 accent-[var(--color-navy)]"
              checked={courtIncluded || withCourt}
              disabled={courtIncluded || !venueId || court == null}
              onChange={(e) => setWithCourt(e.target.checked)}
            />
            <span>
              Bao gồm tiền sân
              <span className="block font-normal text-faint">
                {courtIncluded
                  ? "Học phí khoá học này đã gồm tiền sân — trung tâm trả sân."
                  : !venueId
                    ? "Chọn sân để tính tiền sân."
                    : court == null
                      ? "Sân này chưa có bảng giá thuê (Cài đặt → Sân dạy)."
                      : "Cộng tiền thuê sân của mọi buổi (kể cả buổi tặng) vào tổng học phí."}
              </span>
            </span>
          </label>
          {(included.length > 0 || extraOptions.length > 0) && (
            <div className="mt-1 grid gap-1.5 text-[13px]">
              {included.length > 0 && (
                <div className="text-faint">Khoá học đã gồm: {included.map(serviceLabel).join(", ")}.</div>
              )}
              {extraOptions.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
                  <b className="font-semibold">Dịch vụ thêm:</b>
                  {extraOptions.map((x) => (
                    <label key={x.key} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        className="size-4 accent-[var(--color-navy)]"
                        checked={chosen.includes(x.key)}
                        onChange={() => setExtras(chosen.includes(x.key) ? chosen.filter((k) => k !== x.key) : [...chosen, x.key])}
                      />
                      {x.label} ({dong(services[x.key] ?? 0)}/buổi)
                    </label>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="grid gap-3 rounded-[16px] bg-[var(--color-soft)] p-4">
        <b className="font-semibold">Các buổi học</b>
        <div className="field">
          <span className="label">Học vào các thứ (điền sẵn theo khoảng ngày bên dưới)</span>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {WEEKDAY_SHORT.map((l, i) => {
              const d = i + 1;
              return (
                <button key={d} type="button" className={`chip justify-center ${weekdays.includes(d) ? "on" : ""}`} onClick={() => toggleWeekday(d)} aria-pressed={weekdays.includes(d)}>
                  {l}
                </button>
              );
            })}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <div className="field">
            <label htmlFor="c_from">Từ ngày</label>
            <input id="c_from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} onBlur={refill} />
          </div>
          <div className="field">
            <label htmlFor="c_to">Đến ngày</label>
            <input id="c_to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} onBlur={refill} />
          </div>
          <div className="field">
            <label htmlFor="c_ds">Giờ bắt đầu</label>
            <input id="c_ds" type="time" className="input" value={defStart} onChange={(e) => setDefStart(e.target.value)} onBlur={refill} />
            <span className="text-[12px] text-faint">Kết thúc {plusMinutes(defStart, minutes)} (theo thời lượng)</span>
          </div>
        </div>
        <div>
          <b className="text-[13.5px] font-semibold">
            Đã chọn {sorted.length} / {want} buổi{fee.freeSessions ? ` (${paid} buổi học phí + ${fee.freeSessions} buổi tặng)` : ""}
          </b>
          <p className="sub">Lịch đã thống nhất với học viên và sân. Bấm vào một ngày trên lịch để thêm hoặc bỏ riêng buổi đó.</p>
        </div>
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {months.map((m) => (
            <MonthPicker key={m} month={m} picked={picked} from={from} to={to} onToggle={toggleDay} />
          ))}
        </div>
        {sorted.length > 0 && (
          <div className="overflow-x-auto rounded-[14px] bg-card">
            <table className="tbl">
              <thead>
                <tr>
                  <th>Buổi học</th>
                  <th>Thứ</th>
                  <th>Ngày học</th>
                  <th>Giờ học từ</th>
                  <th>Đến</th>
                  <th>Học phí</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {sorted.map((r, i) => (
                  <tr key={`${r.date}-${i}`}>
                    <td className="num font-semibold">{i + 1}</td>
                    <td className="whitespace-nowrap">{WEEKDAY_LONG[weekdayOf(r.date) - 1]}</td>
                    <td>
                      <input type="date" className="input !h-9 !w-auto" value={r.date} onChange={(e) => e.target.value && patch(i, { date: e.target.value })} aria-label={`Ngày buổi ${i + 1}`} />
                    </td>
                    <td>
                      <input
                        type="time"
                        className="input !h-9 !w-auto"
                        value={r.start}
                        onChange={(e) => patch(i, { start: e.target.value, end: plusMinutes(e.target.value, minutes) })}
                        aria-label={`Giờ bắt đầu buổi ${i + 1}`}
                      />
                    </td>
                    <td>
                      <input type="time" className="input !h-9 !w-auto" value={r.end} onChange={(e) => patch(i, { end: e.target.value })} aria-label={`Giờ kết thúc buổi ${i + 1}`} />
                    </td>
                    <td className="whitespace-nowrap">
                      {isFree(i) ? <span className="pill good">Tặng · chỉ tiền sân</span> : <span className="num">{fee.perSessionNet ? dong(fee.perSessionNet) : "—"}</span>}
                    </td>
                    <td className="text-right">
                      <button type="button" className="btn sm" onClick={() => setRows(rows.filter((x) => x !== r))} aria-label={`Bỏ buổi ${i + 1}`}>
                        Bỏ
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ClassStudents students={students} closers={closers} meId={meId} max={kind === "buoi-le" ? 4 : fmt.max} value={roster} onChange={setRoster} />

      {state?.message && (
        <div className="err" role="alert">
          {state.message}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {missing.length > 0 && <span className="mr-auto text-[13px] text-faint">Còn thiếu: {missing.join(", ")}.</span>}
        <Link href="/quan-ly/lich-day" className="btn ghost">
          Huỷ
        </Link>
        <button className="btn primary" disabled={pending || missing.length > 0}>
          {pending ? "Đang tạo…" : `Tạo khoá học · ${sorted.length} buổi${roster.length ? ` · ${roster.length} học viên` : ""}`}
        </button>
      </div>
    </form>
  );
}
