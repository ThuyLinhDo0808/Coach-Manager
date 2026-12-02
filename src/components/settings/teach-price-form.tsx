"use client";

import { useState } from "react";
import { saveTeachPrices } from "@/app/quan-ly/cai-dat/actions";
import { SaveAct, SaveError, useSave } from "@/components/form-kit";
import { Icon } from "@/components/icon";
import { Hint, SettingsShell } from "@/components/settings/shell";
import { DURATIONS, durationLabel, type TeachPrice } from "@/lib/teach-price";
import { FORMATS, GHEP_PROGRAM, PROGRAMS } from "@/lib/teaching";

type Row = { program: string; format: string; minutes: number; price: string; court_included: boolean };
const money = (s: string) => (s ? new Intl.NumberFormat("vi-VN").format(Number(s)) : "");

/** Cài đặt → Giá dạy: mỗi dòng là học phí 1 buổi cho 1 học viên theo Khoá học × Hình thức × Thời lượng. */
export function TeachPriceForm({ prices }: { prices: TeachPrice[] }) {
  const [rows, setRows] = useState<Row[]>(prices.map((p) => ({ ...p, price: String(p.price) })));
  const payload: TeachPrice[] = rows.map((r) => ({ ...r, price: Number(r.price) || 0 }));
  const save = useSave(saveTeachPrices, payload);
  const patch = (i: number, p: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const add = () => {
    const last = rows.at(-1);
    setRows([...rows, { program: last?.program ?? PROGRAMS[0], format: "1:1", minutes: last?.minutes ?? 90, price: "", court_included: false }]);
  };

  return (
    <form onSubmit={save.onSubmit} noValidate>
      <SettingsShell on="gia-day" sub={`${rows.length} mức giá`} act={<SaveAct save={save} />}>
        <SaveError save={save} />
        <div className="card">
          <h2 className="h2">
            Bảng giá dạy
            <button type="button" className="btn sm" onClick={add}>
              <Icon name="plus" size={14} /> Thêm dòng
            </button>
          </h2>
          {rows.length === 0 ? (
            <p className="sub">Chưa có mức giá nào. Bấm “Thêm dòng” để nhập học phí cho từng khoá học và hình thức học.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>Khoá học</th>
                    <th>Hình thức học</th>
                    <th>Thời lượng / buổi</th>
                    <th className="text-right">Học phí / buổi / học viên (đ)</th>
                    <th>Đã gồm tiền sân</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i}>
                      <td>
                        <select
                          className="input !h-9 !w-auto"
                          value={r.program}
                          onChange={(e) => patch(i, { program: e.target.value, court_included: e.target.value === GHEP_PROGRAM ? true : r.court_included })} aria-label={`Khoá học dòng ${i + 1}`}>
                          {PROGRAMS.map((p) => (
                            <option key={p}>{p}</option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select
                          className="input !h-9 !w-auto"
                          value={r.format}
                          onChange={(e) => patch(i, { format: e.target.value })}
                          aria-label={`Hình thức dòng ${i + 1}`}
                        >
                          {FORMATS.map((f) => (
                            <option key={f.value} value={f.value}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <select className="input !h-9 !w-auto" value={r.minutes} onChange={(e) => patch(i, { minutes: Number(e.target.value) })} aria-label={`Thời lượng dòng ${i + 1}`}>
                          {(DURATIONS.includes(r.minutes) ? DURATIONS : [...DURATIONS, r.minutes]).map((m) => (
                            <option key={m} value={m}>
                              {durationLabel(m)}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="text-right">
                        <input
                          className="input num !h-9 !w-[150px] text-right"
                          inputMode="numeric"
                          value={money(r.price)}
                          onChange={(e) => patch(i, { price: e.target.value.replace(/\D/g, "").slice(0, 9) })}
                          placeholder="0"
                          aria-label={`Học phí dòng ${i + 1}`}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          className="size-4 accent-[var(--color-navy)]"
                          checked={r.court_included}
                          onChange={(e) => patch(i, { court_included: e.target.checked })}
                          aria-label={`Đã gồm tiền sân dòng ${i + 1}`}
                        />
                      </td>
                      <td className="text-right">
                        <button type="button" className="btn sm" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={`Bỏ dòng ${i + 1}`}>
                          Bỏ
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Hint>
            Tạo lịch dạy tự điền học phí theo bảng này khi chọn khoá học, hình thức học và thời lượng. “Đã gồm tiền sân” (mặc định với Lớp học ghép): học viên
            không phải trả thêm tiền sân, trung tâm trả sân.
          </Hint>
        </div>
      </SettingsShell>
    </form>
  );
}
