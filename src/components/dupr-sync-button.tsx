"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { duprRefreshed, duprToken } from "@/app/_actions/dupr";
import { duprSyncError } from "@/lib/dupr-sync-message";

/**
 * Nút lấy điểm DUPR mới nhất từ NexusZone. Gọi thẳng từ trình duyệt (như trang đăng nhập) vì tường lửa Cloudflare
 * của api.nexuszone.vn chặn yêu cầu từ máy chủ Vercel (403). Máy chủ NexusZone xác minh phiên rồi ghi điểm vào database.
 */
export function DuprSyncButton({ apiUrl, label, className = "btn primary w-fit", emptyHint }: { apiUrl: string; label: string; className?: string; emptyHint: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const run = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const token = await duprToken();
      if (!token) return setMsg({ ok: false, text: "Phiên đăng nhập đã hết, bạn đăng nhập lại rồi thử lại." });
      const res = await fetch(`${apiUrl}/api/public/auth/academy-dupr`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: "{}",
      });
      const body = (await res.json().catch(() => null)) as { updated?: number; error?: string; code?: string } | null;
      if (!res.ok) return setMsg({ ok: false, text: duprSyncError(res.status, body) });
      const n = Number(body?.updated) || 0;
      await duprRefreshed();
      router.refresh();
      setMsg({ ok: true, text: n ? `Đã cập nhật điểm cho ${n} hồ sơ.` : emptyHint });
    } catch {
      setMsg({ ok: false, text: "Chưa kết nối được api.nexuszone.vn, bạn kiểm tra mạng rồi thử lại." });
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="grid gap-2">
      <button type="button" className={className} onClick={run} disabled={busy}>
        {busy ? "Đang lấy điểm…" : label}
      </button>
      {msg && (
        <div className={msg.ok ? "text-[13px] font-semibold text-good" : "err"} role={msg.ok ? "status" : "alert"}>
          {msg.text}
        </div>
      )}
    </div>
  );
}
