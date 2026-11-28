"use client";

import { useActionState } from "react";
import { clearNzLink, createNzLinkCode } from "@/app/quan-ly/_actions/teaching";
import { CopyButton } from "@/components/copy-button";

/** Thẻ "Tài khoản NexusZone" ở trang học viên: tạo mã liên kết, xem trạng thái, DUPR lấy từ Play. */
export function NzLinkCard({ studentId, linkedAt, dupr, duprAt, canEdit }: { studentId: string; linkedAt: string | null; dupr: number | null; duprAt: string | null; canEdit: boolean }) {
  const [state, action, pending] = useActionState(createNzLinkCode, null);
  const day = (iso: string) => new Date(iso).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" });
  return (
    <section className="card">
      <h2 className="h2">
        Tài khoản NexusZone
        <span className={`pill ${linkedAt ? "good" : "n"}`}>{linkedAt ? "Đã liên kết" : "Chưa liên kết"}</span>
      </h2>
      {linkedAt ? (
        <div className="grid gap-1 text-[13px]">
          <div>Liên kết từ {day(linkedAt)}. Học viên xem lịch học và số buổi còn lại ngay trong NexusZone Play.</div>
          <div>
            DUPR trên NexusZone: <b>{dupr != null ? Number(dupr).toFixed(2) : "chưa có"}</b>
            {duprAt && <span className="text-faint"> · cập nhật {day(duprAt)}</span>}
          </div>
          {canEdit && (
            <form action={clearNzLink} className="mt-1.5">
              <input type="hidden" name="student_id" value={studentId} />
              <button className="btn sm ghost">Huỷ liên kết</button>
            </form>
          )}
        </div>
      ) : (
        <div className="grid gap-2 text-[13px]">
          <p className="text-muted">Học viên dùng NexusZone Play thì liên kết để xem lịch học, số buổi còn lại trong Play; DUPR của học viên tự cập nhật về đây.</p>
          {canEdit && !state?.code && (
            <form action={action}>
              <input type="hidden" name="student_id" value={studentId} />
              <button className="btn sm navy" disabled={pending}>{pending ? "Đang tạo…" : "Tạo mã liên kết"}</button>
            </form>
          )}
          {state?.code && (
            <div className="soft grid gap-2">
              <div className="num text-center text-[22px] font-extrabold tracking-wider">{state.code}</div>
              <div className="text-faint">Gửi mã cho học viên. Học viên mở NexusZone Play → Lớp học → NexusZone Academy → nhập mã. Mã dùng một lần, hết hạn sau 14 ngày.</div>
              <CopyButton label="Sao chép tin nhắn" text={`Mã liên kết NexusZone Academy của bạn: ${state.code}. Mở NexusZone Play → Lớp học → NexusZone Academy → nhập mã để xem lịch học. Mã hết hạn sau 14 ngày.`} className="btn sm ghost" />
            </div>
          )}
          {state?.error && <span className="err">{state.error}</span>}
        </div>
      )}
    </section>
  );
}
