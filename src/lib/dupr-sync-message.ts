// Lời báo khi lấy điểm DUPR từ máy chủ NexusZone (POST /api/public/auth/academy-dupr), dùng chung cho máy chủ web và trình duyệt.

/** Lý do chưa lấy được điểm, theo mã trả về và nội dung (body null khi không phải JSON). */
export function duprSyncError(status: number, body: { error?: string; code?: string } | null): string {
  const why =
    status === 404
      ? "máy chủ NexusZone chưa có chức năng này (cần deploy bản backend mới trên Render)"
      : body?.code === "academy_off"
        ? "máy chủ NexusZone chưa có COACH_WEB_SUPABASE_URL / COACH_WEB_SERVICE_KEY"
        : body?.code === "academy_unavailable"
          ? "máy chủ NexusZone gọi database Academy bị lỗi — thường do chưa chạy migration 20261211000000_dupr_id.sql trên Supabase Academy"
          : body?.code === "bad_session"
            ? "phiên đăng nhập hết hạn, bạn đăng nhập lại rồi thử lại"
            : body?.error
              ? body.error
              : status === 403
                ? "tường lửa Cloudflare của api.nexuszone.vn chặn yêu cầu (mã 403)"
                : `máy chủ trả mã ${status}`;
  return `Chưa lấy được điểm: ${why}.`;
}
