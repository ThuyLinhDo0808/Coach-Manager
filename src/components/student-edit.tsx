"use client";

import { useActionState, useRef } from "react";
import { useFormStatus } from "react-dom";
import { quickUpdateStudent } from "@/app/quan-ly/_actions/teaching";
import { Icon } from "@/components/icon";
import { StudentFields, type StudentDefaults } from "@/components/student-fields";
import { STUDENT_STATUSES } from "@/lib/teaching";
import type { Member } from "@/lib/types";

function Save() {
  const { pending } = useFormStatus();
  return (
    <button className="btn primary" disabled={pending}>
      {pending ? "Đang lưu…" : "Lưu"}
    </button>
  );
}

/** Nút "Sửa" ở danh sách học viên: mở popup sửa thông tin (cùng các ô như Thêm học viên); đóng bằng ✕, vẫn ở danh sách. */
export function StudentEdit({
  id,
  name,
  status,
  note,
  members,
  classes,
  d,
  classLocked,
}: {
  id: string;
  name: string;
  status: string;
  note: string | null;
  members: Member[];
  classes: { id: string; title: string }[];
  d: StudentDefaults;
  classLocked?: string | null;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, action] = useActionState(quickUpdateStudent, null);
  return (
    <>
      <button type="button" className="btn sm" onClick={() => ref.current?.showModal()}>
        Sửa
      </button>
      <dialog ref={ref} className="sheet" aria-label={`Sửa học viên ${name}`} onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <form action={action} className="grid gap-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-[19px] font-semibold">Sửa học viên</h2>
            <button type="button" className="btn sm size-9 !p-0 justify-center" onClick={() => ref.current?.close()} aria-label="Đóng">
              <Icon name="x" size={18} />
            </button>
          </div>
          <input type="hidden" name="id" value={id} />
          <StudentFields p={`e${id.slice(0, 8)}`} members={members} classes={classes} d={d} classLocked={classLocked} />
          <div className="grid gap-3.5 md:grid-cols-3">
            <div className="field">
              <label htmlFor={`st_${id}`}>Trạng thái</label>
              <select id={`st_${id}`} name="status" className="input" defaultValue={status}>
                {STUDENT_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field md:col-span-2">
              <label htmlFor={`nt_${id}`}>Ghi chú</label>
              <input id={`nt_${id}`} name="note" className="input" maxLength={1000} defaultValue={note ?? ""} />
            </div>
          </div>
          {state?.message && (
            <div className={state.ok ? "text-[13px] font-semibold text-good" : "err"} role={state.ok ? "status" : "alert"}>
              {state.message}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn ghost" onClick={() => ref.current?.close()}>
              Đóng
            </button>
            <Save />
          </div>
        </form>
      </dialog>
    </>
  );
}
