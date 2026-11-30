import { ActionForm, Submit } from "@/components/action-form";
import { refundEnrollment } from "@/app/quan-ly/_actions/teaching";
import { dong } from "@/lib/money";

export type RefundQuote = { allowed: boolean; reason: string; used: number; total: number | null; amount: number; paid: number };

const REASON: Record<string, string> = {
  no_refund: "Quy định lớp học đang không cho hoàn phí.",
  per_session: "Gói trả theo buổi: không có học phí trả trước để hoàn.",
  too_many_sessions: "Đã học quá số buổi được hoàn theo Quy định lớp học.",
  nothing_paid: "Số đã đóng chưa vượt phần đã học nên không còn gì để hoàn.",
  not_active: "Đăng ký không còn đang học.",
};

/** Hoàn phí theo Quy định lớp học: hiện số được hoàn và nút xác nhận (Team Leader / quản lý đào tạo). */
export function RefundCard({ enrollmentId, classTitle, quote, afterSessions, pct }: { enrollmentId: string; classTitle: string; quote: RefundQuote; afterSessions: number; pct: number }) {
  return (
    <details className="card">
      <summary className="cursor-pointer font-bold">Hoàn phí · {classTitle}</summary>
      <p className="mt-2 text-[13px] text-muted">
        Quy định: không hài lòng sau tối đa {afterSessions} buổi thì hoàn {pct}% học phí các buổi còn lại (không quá số đã đóng trừ phần đã học).
        Đã học {quote.used}{quote.total ? `/${quote.total}` : ""} buổi · đã đóng {dong(quote.paid)}.
      </p>
      {quote.allowed ? (
        <ActionForm action={refundEnrollment} className="mt-3 grid gap-2">
          <input type="hidden" name="enrollment_id" value={enrollmentId} />
          <div className="num text-[15px]">Số hoàn: <b>{dong(quote.amount)}</b></div>
          <input name="note" className="input" maxLength={150} placeholder="Lý do (không bắt buộc)" aria-label="Lý do hoàn phí" />
          <Submit className="btn danger w-fit" pendingText="Đang ghi…">Hoàn {dong(quote.amount)} và cho nghỉ</Submit>
          <p className="text-xs text-faint">Ghi một dòng chi “Hoàn tiền” vào Sổ thu chi và chuyển đăng ký sang nghỉ (các buổi sau không trừ, không chia tiền). Bạn tự chuyển khoản cho học viên.</p>
        </ActionForm>
      ) : (
        <p className="mt-2 text-[13px] font-semibold text-warn">{REASON[quote.reason] ?? "Không đủ điều kiện hoàn phí."}</p>
      )}
    </details>
  );
}
