"use server";

import { requirePerm } from "@/lib/auth";
import { parseRoster } from "@/lib/dupr";
import { revalidateZones } from "@/lib/revalidate";
import { serverClient } from "@/lib/supabase/server";

/** Điểm theo DUPR ID (không tên) để trình duyệt gửi tiếp sang NexusZone Play sau khi nhập xong. */
export type SharedRow = { dupr_id: string; doubles: number | null; doubles_rel: number | null; singles: number | null; singles_rel: number | null };
type State = { ok?: boolean; message: string; share?: SharedRow[] } | null;

const ERRORS: Record<string, string> = {
  not_allowed: "Chỉ Quản lý đào tạo nhập được file DUPR.",
  empty_file: "File trống.",
  too_many_rows: "Mỗi lần nhập tối đa 5000 thành viên.",
  no_dupr_id: "Không thấy DUPR ID nào trong file.",
};

/** Nhập file thành viên club DUPR (dupr.com → club → Members → Export CSV). */
export async function importDuprFile(_p: State, f: FormData): Promise<State> {
  const session = await requirePerm("hoc-vien-sua");
  const file = f.get("file");
  if (!(file instanceof File) || file.size === 0) return { message: "Bạn chọn file CSV tải từ DUPR nhé." };
  if (file.size > 900_000) return { message: "File lớn quá (tối đa khoảng 900 KB)." };
  const parsed = parseRoster(await file.text());
  if ("error" in parsed) return { message: parsed.error };
  const db = await serverClient();
  const { data, error } = await db.rpc("import_dupr_roster", { p_coach: session.coach.id, p_rows: parsed.rows });
  if (error) {
    const key = Object.keys(ERRORS).find((k) => error.message.includes(k));
    if (!key) console.error("importDuprFile", error);
    return { message: key ? ERRORS[key] : "Chưa nhập được file, bạn thử lại nhé." };
  }
  const r = data as { rows: number; matched: number; updated: number };
  revalidateZones();
  return {
    ok: true,
    share: parsed.rows
      .filter((x) => x.doubles != null || x.singles != null)
      .map((x) => ({ dupr_id: x.dupr_id, doubles: x.doubles, doubles_rel: x.doubles_rel, singles: x.singles, singles_rel: x.singles_rel })),
    message: `Đã đọc ${r.rows} thành viên${parsed.duplicates ? ` (bỏ ${parsed.duplicates} dòng lặp)` : ""}: ${r.updated} học viên được cập nhật điểm${r.matched > r.updated ? `, ${r.matched - r.updated} người chưa có điểm đôi trên DUPR` : ""}.`,
  };
}

