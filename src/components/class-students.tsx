"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/icon";
import { GENDERS } from "@/lib/labels";
import { SHOW_PERSONAL } from "@/lib/privacy";

type Person = { id: string; name: string };
export type PickStudent = { id: string; name: string; phone: string | null; busy: boolean };
/** Một học viên của khoá: có sẵn (id) hoặc mới (tên, SĐT, giới tính) + người chốt. */
export type PickedStudent = { id?: string; name: string; phone?: string; gender?: string; closer: string };

/**
 * Học viên của khoá ngay trong form Tạo khoá học (03/12/2026): một dòng chip + nút "Thêm học viên" mở popup
 * (chọn học viên có sẵn hoặc nhập học viên mới, kèm người chốt). Ô trong popup không có `name` — dữ liệu gửi qua
 * ô ẩn `students_json` để không lẫn vào form tạo lớp.
 */
export function ClassStudents({
  students,
  closers,
  meId,
  max,
  value,
  onChange,
}: {
  students: PickStudent[];
  closers: Person[];
  meId: string;
  /** Sĩ số theo hình thức học (1:2 → 2). */
  max: number;
  value: PickedStudent[];
  onChange: (v: PickedStudent[]) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const defCloser = closers.some((c) => c.id === meId) ? meId : (closers[0]?.id ?? "");
  const [mode, setMode] = useState<"co-san" | "moi">("co-san");
  const [q, setQ] = useState("");
  const [pickId, setPickId] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [gender, setGender] = useState("");
  const [closer, setCloser] = useState(defCloser);
  const [err, setErr] = useState("");

  const taken = new Set(value.map((v) => v.id).filter(Boolean));
  const needle = q.trim().toLowerCase();
  const options = students
    .filter((s) => !taken.has(s.id) && (!needle || s.name.toLowerCase().includes(needle) || (SHOW_PERSONAL && (s.phone ?? "").includes(needle))))
    .sort((a, b) => Number(a.busy) - Number(b.busy))
    .slice(0, 60);

  const open = () => {
    setMode(students.length ? "co-san" : "moi");
    setQ("");
    setPickId("");
    setName("");
    setPhone("");
    setGender("");
    setCloser(defCloser);
    setErr("");
    ref.current?.showModal();
  };
  const add = () => {
    if (!closer) return setErr("Chọn người chốt.");
    if (mode === "co-san") {
      const s = students.find((x) => x.id === pickId);
      if (!s) return setErr("Chọn một học viên.");
      onChange([...value, { id: s.id, name: s.name, closer }]);
    } else {
      if (name.trim().length < 2) return setErr("Điền họ tên học viên.");
      const digits = phone.replace(/\D/g, "");
      if (phone.trim() && digits.length !== 10) return setErr("Số điện thoại cần 10 chữ số.");
      onChange([...value, { name: name.trim(), phone: digits || undefined, gender: gender || undefined, closer }]);
    }
    ref.current?.close();
  };

  return (
    <section className="flex flex-wrap items-center gap-2 rounded-[16px] bg-[var(--color-soft)] p-4" aria-label="Học viên của khoá">
      <input type="hidden" name="students_json" value={JSON.stringify(value)} />
      <b className="mr-1 text-[15px] font-semibold">
        Học viên{" "}
        <span className={`font-normal ${value.length > max ? "text-warn" : "text-faint"}`}>
          {value.length}/{max}
        </span>
      </b>
      {value.map((v, i) => (
        <span key={`${v.id ?? v.name}-${i}`} className="chip on" title={`Người chốt: ${closers.find((c) => c.id === v.closer)?.name ?? "?"}`}>
          {v.name}
          {!v.id && <span className="font-normal opacity-75">(mới)</span>}
          <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Bỏ ${v.name}`} className="-mr-1 inline-flex">
            <Icon name="x" size={14} />
          </button>
        </span>
      ))}
      <button type="button" className="btn sm" onClick={open}>
        <Icon name="plus" size={14} /> Thêm học viên
      </button>
      <span className="ml-auto text-[13px] text-faint">{value.length > max ? `Nhiều hơn sĩ số lớp ${max} người` : "Có thể thêm sau ở trang khoá học"}</span>

      <dialog ref={ref} className="sheet" style={{ width: "min(560px, calc(100vw - 16px))" }} aria-label="Thêm học viên vào khoá" onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="grid gap-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[19px] font-semibold">Thêm học viên vào khoá</h2>
            <button type="button" className="iconbtn" onClick={() => ref.current?.close()} aria-label="Đóng">
              <Icon name="x" size={16} />
            </button>
          </div>
          <div className="seg w-fit">
            <button type="button" className={mode === "co-san" ? "on" : ""} onClick={() => setMode("co-san")}>
              Học viên có sẵn
            </button>
            <button type="button" className={mode === "moi" ? "on" : ""} onClick={() => setMode("moi")}>
              Học viên mới
            </button>
          </div>
          {mode === "co-san" ? (
            <div className="grid gap-2">
              <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={SHOW_PERSONAL ? "Tìm theo tên hoặc số điện thoại…" : "Tìm theo tên…"} aria-label="Tìm học viên" />
              <div className="grid max-h-[260px] gap-1 overflow-y-auto">
                {options.length === 0 && <p className="sub px-1 py-2">Không có học viên phù hợp — chuyển sang “Học viên mới”.</p>}
                {options.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setPickId(s.id)}
                    className={`flex items-center justify-between gap-2 rounded-[12px] px-3 py-2 text-left ${pickId === s.id ? "bg-navy text-[var(--color-on)]" : "hover:bg-[var(--color-hover)]"}`}
                    aria-pressed={pickId === s.id}
                  >
                    <span className="min-w-0 truncate font-medium">{s.name}</span>
                    <span className={`flex-none text-[12.5px] ${pickId === s.id ? "" : "text-faint"}`}>{[SHOW_PERSONAL ? s.phone : null, s.busy ? "đang học lớp khác" : "chưa xếp lớp"].filter(Boolean).join(" · ")}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="field md:col-span-2">
                <label htmlFor="ns_name">Họ tên *</label>
                <input id="ns_name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
              </div>
              {SHOW_PERSONAL && (
                <div className="field">
                  <label htmlFor="ns_phone">Số điện thoại</label>
                  <input id="ns_phone" className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              )}
              <div className="field">
                <label htmlFor="ns_gender">Giới tính</label>
                <select id="ns_gender" className="input" value={gender} onChange={(e) => setGender(e.target.value)}>
                  <option value="">Chưa rõ</option>
                  {GENDERS.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
          <div className="field">
            <label htmlFor="ns_closer">Người chốt (nhận 10% mỗi buổi học viên học)</label>
            <select id="ns_closer" className="input" value={closer} onChange={(e) => setCloser(e.target.value)}>
              <option value="" disabled>
                Chọn…
              </option>
              {closers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          {err && (
            <p className="text-[13px] text-bad" role="alert">
              {err}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn ghost" onClick={() => ref.current?.close()}>
              Huỷ
            </button>
            <button type="button" className="btn primary" onClick={add}>
              Thêm vào khoá
            </button>
          </div>
        </div>
      </dialog>
    </section>
  );
}
