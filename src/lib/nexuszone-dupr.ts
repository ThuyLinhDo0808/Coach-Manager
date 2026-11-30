import "server-only";
import { NEXUSZONE_API_URL } from "@/lib/env";
import { serverClient } from "@/lib/supabase/server";

/**
 * Nhờ máy chủ NexusZone gửi điểm DUPR mới nhất nó biết (file club DUPR các CLB trên Play đưa lên) cho các DUPR ID
 * của trung tâm mà người đang đăng nhập quản lý; học viên đăng nhập thì gửi DUPR ID + điểm trong hồ sơ Play của họ.
 * Máy chủ xác minh phiên đăng nhập của web này rồi ghi qua các hàm nz_dupr_* (20261211000000_dupr_id.sql).
 * Trả số học viên được cập nhật, hoặc null khi chưa nối được (không chặn việc đang làm).
 */
export async function syncDuprFromNexusZone(): Promise<number | null> {
  try {
    const db = await serverClient();
    const { data } = await db.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return null;
    const res = await fetch(`${NEXUSZONE_API_URL}/api/public/auth/academy-dupr`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { updated?: number };
    return Number(body.updated) || 0;
  } catch {
    return null;
  }
}
