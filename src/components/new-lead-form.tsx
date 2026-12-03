"use client";

import { useEffect, useRef, useState } from "react";
import { createLeadFull } from "@/app/quan-ly/nhu-cau/actions";
import { Icon } from "@/components/icon";
import { LeadForm } from "@/components/lead-form";
import { LEAD_ORIGINS } from "@/lib/types";

/**
 * Nút "Thêm nhu cầu" + popup: đúng form chuẩn 3 bước (Về bạn · Kinh nghiệm · Mong muốn) như form học viên tự điền,
 * người trực hotline / sale hỏi học viên từng mục; thêm ô Nguồn. Đóng bằng ✕ hoặc Huỷ, vẫn ở bảng nhu cầu.
 */
export function NewLeadForm({ courses, openAtStart = false }: { courses: { id: string; title: string }[]; openAtStart?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Mỗi lần mở là một form mới (không giữ dữ liệu lần trước).
  const [round, setRound] = useState(0);
  const origins = LEAD_ORIGINS.filter((o) => o.value !== "form" && o.value !== "nexuszone").map((o) => ({ value: o.value, label: o.label }));
  const open = () => {
    setRound((r) => r + 1);
    ref.current?.showModal();
  };
  const close = () => ref.current?.close();
  useEffect(() => {
    if (openAtStart) ref.current?.showModal();
  }, [openAtStart]);
  return (
    <>
      <button type="button" className="btn primary" onClick={open}>
        <Icon name="plus" /> Thêm nhu cầu
      </button>
      <dialog ref={ref} className="sheet !max-w-[760px] !bg-[var(--color-page)]" aria-label="Thêm nhu cầu" onClick={(e) => e.target === ref.current && close()}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-[19px] font-semibold">Thêm nhu cầu</h2>
          <button type="button" className="btn sm size-9 justify-center !p-0" onClick={close} aria-label="Đóng">
            <Icon name="x" size={18} />
          </button>
        </div>
        <LeadForm key={round} courses={courses} preselectedCourseId={null} submit={createLeadFull} staff={{ origins, onCancel: close }} />
      </dialog>
    </>
  );
}
