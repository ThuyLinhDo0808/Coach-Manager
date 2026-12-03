"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { duprToken } from "@/app/_actions/dupr";
import { duprSyncError } from "@/lib/dupr-sync-message";
import type { SharedRow } from "@/app/quan-ly/hoc-vien/dupr/actions";

type State = { ok?: boolean; message: string; share?: SharedRow[] } | null;

/**
 * Nhập file thành viên club DUPR, rồi gửi tiếp điểm (theo DUPR ID, không tên) sang NexusZone Play để trang người
 * chơi play.nexuszone.vn cũng có điểm mới. Gọi thẳng từ trình duyệt vì tường lửa của api.nexuszone.vn chặn yêu
 * cầu từ máy chủ Vercel. Máy chủ NexusZone kiểm phiên đăng nhập là Quản lý đào tạo (nz_dupr_ids) rồi mới ghi.
 * Gửi không được thì việc nhập file ở đây vẫn xong; chỉ báo dòng lỗi bên dưới.
 */
export function DuprImportForm({ action, apiUrl }: { action: (prev: State, form: FormData) => Promise<State>; apiUrl: string }) {
  const [state, formAction] = useActionState(action, null);
  const [play, setPlay] = useState<{ ok: boolean; text: string } | null>(null);
  const sent = useRef<State>(null);

  useEffect(() => {
    if (!state?.ok || !state.share?.length || sent.current === state) return;
    sent.current = state;
    const rows = state.share;
    setPlay({ ok: true, text: "Đang gửi điểm sang NexusZone Play…" });
    (async () => {
      try {
        const token = await duprToken();
        if (!token) return setPlay({ ok: false, text: "Phiên đăng nhập đã hết nên chưa gửi được điểm sang NexusZone Play." });
        const res = await fetch(`${apiUrl}/api/public/auth/academy-dupr-roster`, {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ rows }),
        });
        const body = (await res.json().catch(() => null)) as { rows?: number; saved?: number; error?: string; code?: string } | null;
        if (!res.ok) return setPlay({ ok: false, text: `Chưa gửi được sang NexusZone Play: ${duprSyncError(res.status, body).replace(/^Chưa lấy được điểm: /, "")}` });
        const n = Number(body?.saved) || 0;
        setPlay({ ok: true, text: n ? `Đã gửi điểm mới của ${n} DUPR ID sang NexusZone Play.` : "NexusZone Play đã có điểm này rồi." });
      } catch {
        setPlay({ ok: false, text: "Chưa kết nối được api.nexuszone.vn nên chưa gửi được điểm sang NexusZone Play." });
      }
    })();
  }, [state, apiUrl]);

  return (
    <form action={formAction} className="grid gap-3">
      <input name="file" type="file" accept=".csv,text/csv" required className="block w-full text-[14px] text-muted file:mr-3 file:rounded-full file:border-0 file:bg-[var(--color-soft)] file:px-4 file:py-2.5 file:font-semibold file:text-navy" aria-label="File thành viên DUPR" />
      <Submit />
      {state?.message && (
        <div className={state.ok ? "text-[13px] font-semibold text-good" : "err"} role={state.ok ? "status" : "alert"}>
          {state.message}
        </div>
      )}
      {play && (
        <div className={play.ok ? "text-[13px] text-muted" : "err"} role={play.ok ? "status" : "alert"}>
          {play.text}
        </div>
      )}
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button className="btn primary w-fit" disabled={pending}>
      {pending ? "Đang nhập…" : "Nhập file"}
    </button>
  );
}
