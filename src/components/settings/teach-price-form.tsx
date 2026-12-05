"use client";

import { useState } from "react";
import { saveTeachPrices } from "@/app/quan-ly/cai-dat/actions";
import { SaveAct, SaveError, useSave } from "@/components/form-kit";
import { Icon } from "@/components/icon";
import { Hint, SettingsShell } from "@/components/settings/shell";
import { SERVICES, type ServiceKey, type ServicePrices, type TeachPrice } from "@/lib/teach-price";
import { FORMATS, GHEP_PROGRAM, PROGRAMS } from "@/lib/teaching";

type Row = { programs: string[]; format: string; price: string; includes: ServiceKey[] };
const money = (s: string) => (s ? new Intl.NumberFormat("vi-VN").format(Number(s)) : "");
const digits = (s: string) => s.replace(/\D/g, "").slice(0, 9);
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

/**
 * Cài đặt → Chi phí đào tạo (03/12/2026).
 * Bảng 1: mỗi dòng áp cho nhiều khoá học cùng lúc (ví dụ Cơ bản + Sửa lỗi cùng giá) × một hình thức lớp; học phí 1 giờ / học viên;
 * tick các mục đã gồm (bóng, tiền sân, nhặt bóng, trợ giảng). Bảng 2: chi phí dịch vụ báo giá thêm khi khoá không gồm.
 */
export function TeachPriceForm({ prices, services, matrix }: { prices: TeachPrice[]; services: ServicePrices; matrix?: React.ReactNode }) {
  const [rows, setRows] = useState<Row[]>(prices.map((p) => ({ ...p, price: String(p.price) })));
  const [svc, setSvc] = useState<Record<ServiceKey, string>>(
    Object.fromEntries(SERVICES.map((x) => [x.key, services[x.key] != null ? String(services[x.key]) : ""])) as Record<ServiceKey, string>,
  );
  const payload = {
    prices: rows.map((r) => ({ ...r, price: Number(r.price) || 0 })),
    services: Object.fromEntries(SERVICES.map((x) => [x.key, svc[x.key] ? Number(svc[x.key]) : null])),
  };
  const save = useSave(saveTeachPrices, payload);
  const patch = (i: number, p: Partial<Row>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const add = () => setRows([...rows, { programs: [], format: "1:1", price: "", includes: [] }]);
  // Khoá học đã có giá ở dòng khác cùng hình thức: làm mờ để tránh trùng.
  const takenElsewhere = (i: number, program: string) => rows.some((r, j) => j !== i && r.format === rows[i].format && r.programs.includes(program));

  return (
    <form onSubmit={save.onSubmit} noValidate>
      <SettingsShell on="gia-day" sub={`${rows.length} mức`} act={<SaveAct save={save} />}>
        <SaveError save={save} />
        {/* Bảng học phí đã lưu đứng đầu trang (04/12/2026, chủ sản phẩm) — xem nhanh rồi mới sửa từng mức bên dưới. */}
        {matrix}
        <div className="card">
          <h2 className="h2">
            <span>
              Học phí theo chương trình học
              <span className="sub mt-0.5 block font-normal">Giá 1 giờ dạy cho 1 học viên. Chọn nhiều khoá học cùng giá trong một dòng.</span>
            </span>
            <button type="button" className="btn sm" onClick={add}>
              <Icon name="plus" size={14} /> Thêm mức giá
            </button>
          </h2>
          {rows.length === 0 && <p className="sub">Chưa có mức giá nào. Bấm “Thêm mức giá”, chọn các khoá học cùng giá, hình thức lớp và học phí.</p>}
          <div className="grid gap-3">
            {rows.map((r, i) => (
              <section key={i} className="grid gap-3 rounded-[16px] bg-[var(--color-soft)] p-3.5 lg:grid-cols-[minmax(0,1.6fr)_120px_170px_minmax(0,1.3fr)_auto] lg:items-start">
                <div className="field">
                  <span className="label">Chương trình học</span>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label={`Khoá học dòng ${i + 1}`}>
                    {PROGRAMS.map((p) => {
                      const on = r.programs.includes(p);
                      const taken = !on && takenElsewhere(i, p);
                      return (
                        <button
                          key={p}
                          type="button"
                          className={`chip ${on ? "on" : ""} ${taken ? "opacity-40" : ""}`}
                          aria-pressed={on}
                          title={taken ? "Đã có giá ở dòng khác cùng hình thức" : undefined}
                          onClick={() =>
                            patch(i, {
                              programs: toggle(r.programs, p),
                              includes: p === GHEP_PROGRAM && !on && !r.includes.includes("court") ? [...r.includes, "court"] : r.includes,
                            })
                          }
                        >
                          {p}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="field">
                  <label htmlFor={`tp_f_${i}`}>Hình thức</label>
                  <select id={`tp_f_${i}`} className="input" value={r.format} onChange={(e) => patch(i, { format: e.target.value })}>
                    {FORMATS.map((f) => (
                      <option key={f.value} value={f.value}>
                        Lớp {f.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor={`tp_p_${i}`}>Học phí / giờ / học viên</label>
                  <input
                    id={`tp_p_${i}`}
                    className="input num text-right"
                    inputMode="numeric"
                    placeholder="0"
                    value={money(r.price)}
                    onChange={(e) => patch(i, { price: digits(e.target.value) })}
                  />
                </div>
                <div className="field">
                  <span className="label">Đã gồm</span>
                  <div className="flex flex-wrap gap-x-3.5 gap-y-2 pt-1.5">
                    {SERVICES.map((x) => (
                      <label key={x.key} className="flex items-center gap-1.5 text-[13.5px]">
                        <input
                          type="checkbox"
                          className="size-4 accent-[var(--color-navy)]"
                          checked={r.includes.includes(x.key)}
                          onChange={() => patch(i, { includes: toggle(r.includes, x.key) })}
                        />
                        {x.label}
                      </label>
                    ))}
                  </div>
                </div>
                <button type="button" className="btn sm self-end justify-self-end lg:self-start lg:mt-6" onClick={() => setRows(rows.filter((_, j) => j !== i))} aria-label={`Bỏ dòng ${i + 1}`}>
                  Bỏ
                </button>
              </section>
            ))}
          </div>
          <Hint>Thời lượng mỗi buổi chọn khi Tạo khoá học: học phí buổi = học phí 1 giờ × số giờ. Lớp học ghép mặc định đã gồm tiền sân.</Hint>
        </div>

        <div className="card">
          <h2 className="h2">
            <span>
              Chi phí dịch vụ
              <span className="sub mt-0.5 block font-normal">Báo giá thêm khi khoá học không gồm mà học viên muốn dùng — tính theo buổi, mỗi học viên.</span>
            </span>
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {SERVICES.map((x) => (
              <div key={x.key} className="field">
                <label htmlFor={`sv_${x.key}`}>{x.label}</label>
                <input
                  id={`sv_${x.key}`}
                  className="input num text-right"
                  inputMode="numeric"
                  placeholder={x.key === "court" ? "Theo bảng giá sân" : "0"}
                  value={money(svc[x.key])}
                  onChange={(e) => setSvc({ ...svc, [x.key]: digits(e.target.value) })}
                />
              </div>
            ))}
          </div>
          <Hint>Tiền sân để trống thì tính theo bảng giá thuê của sân (Cài đặt › Sân dạy), chia đều số học viên.</Hint>
        </div>
      </SettingsShell>
    </form>
  );
}
