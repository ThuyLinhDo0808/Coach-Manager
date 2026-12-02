import "server-only";
import { NEXUSZONE_API_URL } from "@/lib/env";
import { duprSyncError } from "@/lib/dupr-sync-message";
import { serverClient } from "@/lib/supabase/server";

/**
 * Nhờ máy chủ NexusZone gửi điểm DUPR mới nhất nó biết (file club DUPR các CLB trên Play đưa lên) cho các DUPR ID
 * của trung tâm mà người đang đăng nhập quản lý; học viên đăng nhập thì gửi DUPR ID + điểm trong hồ sơ Play của họ.
 * Máy chủ xác minh phiên đăng nhập của web này rồi ghi qua các hàm nz_dupr_* (20261211000000_dupr_id.sql).
 * Trả số học viên được cập nhật, hoặc null khi chưa nối được (không chặn việc đang làm).
 */
export async function syncDuprFromNexusZone(): Promise<number | null> {
  const r = await syncDuprDetailed();
  return "updated" in r ? r.updated : null;
}

/** Như trên nhưng trả lý do khi không nối được, để trang DUPR nói rõ cần sửa gì. */
export async function syncDuprDetailed(): Promise<{ updated: number } | { error: string }> {
  try {
    const db = await serverClient();
    const { data } = await db.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return { error: "Phiên đăng nhập đã hết, bạn đăng nhập lại rồi thử lại." };
    const res = await fetch(`${NEXUSZONE_API_URL}/api/public/auth/academy-dupr`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const body = (await res.json().catch(() => null)) as { updated?: number; error?: string; code?: string } | null;
    if (!res.ok) return { error: duprSyncError(res.status, body) };
    return { updated: Number(body?.updated) || 0 };
  } catch {
    return { error: "Chưa kết nối được api.nexuszone.vn (máy chủ không trả lời), bạn thử lại sau ít phút." };
  }
}

/** Mã phiên của người đang đăng nhập, để trình duyệt tự gọi máy chủ NexusZone (Cloudflare chặn yêu cầu từ máy chủ Vercel). */
export async function currentAccessToken(): Promise<string | null> {
  const db = await serverClient();
  const { data } = await db.auth.getSession();
  return data.session?.access_token ?? null;
}
