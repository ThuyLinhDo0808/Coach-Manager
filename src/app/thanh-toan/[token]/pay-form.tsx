"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { reportPaid, type PayState } from "./actions";

function Send() {
  const { pending } = useFormStatus();
  return (
    <button className="btn primary" style={{ height: 52, fontSize: 15 }} disabled={pending}>
      {pending ? "Đang gửi…" : "Tôi đã chuyển khoản"}
    </button>
  );
}

/** Nút "Tôi đã chuyển khoản" kèm ô đính kèm ảnh chuyển khoản. */
export function PayForm({ token, coachId, requireProof }: { token: string; coachId: string; requireProof: boolean }) {
  const [state, action] = useActionState<PayState, FormData>(reportPaid, null);
  return (
    <form action={action} className="mt-4 grid gap-2">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="coach_id" value={coachId} />
      <div className="field">
        <label htmlFor="proof">Ảnh chuyển khoản{requireProof ? " *" : " (nên gửi)"}</label>
        <input id="proof" name="proof" type="file" accept="image/*,application/pdf" required={requireProof} className="input" style={{ paddingTop: 9 }} />
      </div>
      <Send />
      {state?.message && (
        <div className={state.ok ? "text-center text-[13px] font-semibold text-good" : "err"} role={state.ok ? "status" : "alert"}>
          {state.message}
        </div>
      )}
      <p className="text-center text-xs text-faint">Quét mã bằng app ngân hàng: số tiền và nội dung đã điền sẵn. Chuyển xong, chụp màn hình giao dịch, đính kèm rồi bấm nút trên.</p>
    </form>
  );
}
