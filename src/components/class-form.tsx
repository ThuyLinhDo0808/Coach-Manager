"use client";

import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { createClass } from "@/app/quan-ly/_actions/teaching";
import { classCode, FORMATS, NEW_CLASS_KINDS, PROGRAMS } from "@/lib/teaching";
import { addDays, dmy, vnDate, WEEKDAY_LONG, WEEKDAY_SHORT, weekdayOf } from "@/lib/time";

type Person = { id: string; name: string };
type Row = { date: string; start: string; end: string };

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
 * Tạo lịch dạy (02/12/2026): chọn Khoá học + Hình thức học + số thứ tự → mã lớp tự điền (Cơ bản_1:1_K01).
 * Các buổi: chọn thứ trong tuần + khoảng ngày để điền sẵn, bấm từng ngày trên lịch để thêm / bỏ (theo lịch sân thực tế),
 * rồi chỉnh giờ từng buổi trong bảng (mỗi buổi có thể giờ khác nhau).
 */
export function ClassForm({
  venues,
  coaches,
  assistants,
  meId,
  nextNo,
}: {
  venues: { id: string; name: string }[];
  coaches: Person[];
  assistants: Person[];
  meId: string;
  /** Số thứ tự kế tiếp theo "Khoá học|Hình thức". */
  nextNo: Record<string, number>;
}) {
  const [state, action, pending] = useActionState(createClass, null);
  const [kind, setKind] = useState<string>("lop");
  const [program, setProgram] = useState<string>(PROGRAMS[0]);
  const [format, setFormat] = useState<string>("1:1");
  const [no, setNo] = useState<number | null>(null);
  const autoNo = nextNo[`${program}|${format}`] ?? 1;
  const codeNo = no ?? autoNo;
  const fmt = FORMATS.find((f) => f.value === format)!;
  const [maxGhep, setMaxGhep] = useState("6");
  const [price, setPrice] = useState("");
  const [target, setTarget] = useState("10");
  const [weekdays, setWeekdays] = useState<number[]>([]);
  const [from, setFrom] = useState(vnDate());
  const [to, setTo] = useState(addDays(vnDate(), 59));
  const [defStart, setDefStart] = useState("18:00");
  const [defEnd, setDefEnd] = useState("20:00");
  const [rows, setRows] = useState<Row[]>([]);

  const want = kind === "buoi-le" ? Math.max(1, Number(target) || 1) : Number(target) || 0;
  const fill = (days: number[], a = from, b = to, n = want) => {
    if (!days.length) return;
    const out: Row[] = [];
    for (let d = a; d <= b && out.length < n; d = addDays(d, 1)) if (days.includes(weekdayOf(d))) out.push({ date: d, start: defStart, end: defEnd });
    setRows(out);
  };
  const toggleWeekday = (d: number) => {
    const next = weekdays.includes(d) ? weekdays.filter((x) => x !== d) : [...weekdays, d].sort();
    setWeekdays(next);
    if (next.length) fill(next);
  };
  const sorted = useMemo(() => [...rows].sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1)), [rows]);
  const picked = useMemo(() => new Set(rows.map((r) => r.date)), [rows]);
  const toggleDay = (d: string) =>
    setRows(picked.has(d) ? rows.filter((r) => r.date !== d) : [...rows, { date: d, start: defStart, end: defEnd }]);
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
  const bad = sorted.some((r) => !r.start || !r.end || r.end <= r.start);

  return (
    <form action={action} className="card mb-4 grid gap-4" aria-label="Tạo lịch dạy">
      <div className="seg w-fit">
        {NEW_CLASS_KINDS.map((k) => (
          <button key={k.value} type="button" className={kind === k.value ? "on" : ""} onClick={() => setKind(k.value)}>
            {k.label}
          </button>
        ))}
      </div>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="schedule_text" value={scheduleText} />
      <input type="hidden" name="sessions_json" value={JSON.stringify(sorted)} />

      <div className="grid gap-3.5 md:grid-cols-4">
        <div className="field">
          <label htmlFor="c_program">Khoá học</label>
          <select id="c_program" name="program" className="input" value={program} onChange={(e) => (setProgram(e.target.value), setNo(null))}>
            {PROGRAMS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="c_format">Hình thức học</label>
          <select id="c_format" name="format" className="input" value={format} onChange={(e) => (setFormat(e.target.value), setNo(null))}>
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
          <label htmlFor="c_venue">Sân</label>
          <select id="c_venue" name="venue_id" className="input" defaultValue="">
            <option value="">Chưa chọn</option>
            {venues.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="c_max">Sĩ số tối đa</label>
          <input
            id="c_max"
            name="max_students"
            inputMode="numeric"
            className="input"
            value={fmt.max ?? maxGhep}
            readOnly={fmt.max != null}
            onChange={(e) => setMaxGhep(e.target.value.replace(/\D/g, ""))}
          />
        </div>
        <div className="field">
          <label htmlFor="c_price">Học phí (đ)</label>
          <input id="c_price" name="price" inputMode="numeric" className="input" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ""))} />
        </div>
        <div className="field">
          <label htmlFor="c_target">Số buổi</label>
          <input
            id="c_target"
            inputMode="numeric"
            className="input"
            value={kind === "buoi-le" ? target || "1" : target}
            onChange={(e) => setTarget(e.target.value.replace(/\D/g, "").slice(0, 3))}
            onBlur={() => weekdays.length && fill(weekdays)}
          />
        </div>
      </div>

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
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div className="field">
            <label htmlFor="c_from">Từ ngày</label>
            <input id="c_from" type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} onBlur={() => weekdays.length && fill(weekdays)} />
          </div>
          <div className="field">
            <label htmlFor="c_to">Đến ngày</label>
            <input id="c_to" type="date" className="input" value={to} onChange={(e) => setTo(e.target.value)} onBlur={() => weekdays.length && fill(weekdays)} />
          </div>
          <div className="field">
            <label htmlFor="c_ds">Giờ mặc định từ</label>
            <input id="c_ds" type="time" className="input" value={defStart} onChange={(e) => setDefStart(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="c_de">Đến</label>
            <input id="c_de" type="time" className="input" value={defEnd} onChange={(e) => setDefEnd(e.target.value)} />
          </div>
        </div>
        <div>
          <b className="text-[13.5px] font-semibold">
            Sẽ tạo {sorted.length} buổi{want ? ` / ${want} buổi dự kiến` : ""}
          </b>
          <p className="sub">Bấm vào một ngày trên lịch để thêm hoặc bỏ riêng buổi đó (ví dụ sân kín giờ, nghỉ lễ, học viên tự chọn ngày).</p>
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
                      <input type="time" className="input !h-9 !w-auto" value={r.start} onChange={(e) => patch(i, { start: e.target.value })} aria-label={`Giờ bắt đầu buổi ${i + 1}`} />
                    </td>
                    <td>
                      <input type="time" className="input !h-9 !w-auto" value={r.end} onChange={(e) => patch(i, { end: e.target.value })} aria-label={`Giờ kết thúc buổi ${i + 1}`} />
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
        {bad && <div className="err">Có buổi giờ kết thúc chưa sau giờ bắt đầu.</div>}
      </section>

      <div className="grid gap-3.5 md:grid-cols-2">
        <div className="field">
          <label htmlFor="c_coach">Coach dạy chính</label>
          <select id="c_coach" name="main_coach_id" className="input" defaultValue={coaches.some((c) => c.id === meId) ? meId : (coaches[0]?.id ?? "")}>
            <option value="">Chưa phân công</option>
            {coaches.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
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
      </div>
      <label className="flex items-center gap-2 text-[13px] font-semibold">
        <input type="checkbox" name="is_recruiting" defaultChecked className="size-4 accent-[var(--color-navy)]" />
        Hiện ở “Lớp đang tuyển” trên trang công khai
      </label>
      <label className="flex items-start gap-2 text-[13px] font-semibold">
        <input type="checkbox" name="center_pays_court" className="mt-0.5 size-4 accent-[var(--color-navy)]" />
        <span>
          Lớp đặc thù: trung tâm chịu tiền sân / bóng
          <span className="block font-normal text-faint">Mặc định học viên tự trả tiền sân, bóng (ngoài học phí). Bật khi trung tâm trả thay, ví dụ lớp ghép.</span>
        </span>
      </label>
      {state?.message && (
        <div className="err" role="alert">
          {state.message}
        </div>
      )}
      <div className="flex justify-end gap-2">
        <Link href="/quan-ly/lich-day" className="btn ghost">
          Huỷ
        </Link>
        <button className="btn primary" disabled={pending || bad}>
          {pending ? "Đang tạo…" : sorted.length ? `Tạo lớp · ${sorted.length} buổi` : "Tạo lớp (chưa có buổi)"}
        </button>
      </div>
    </form>
  );
}
