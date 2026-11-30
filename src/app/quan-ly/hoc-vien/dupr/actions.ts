"use server";

import { requirePerm } from "@/lib/auth";
import { parseRoster } from "@/lib/dupr";
import { syncDuprFromNexusZone } from "@/lib/nexuszone-dupr";
import { revalidateZones } from "@/lib/revalidate";
import { serverClient } from "@/lib/supabase/server";

type State = { ok?: boolean; message: string } | null;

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
    message: `Đã đọc ${r.rows} thành viên${parsed.duplicates ? ` (bỏ ${parsed.duplicates} dòng lặp)` : ""}: ${r.updated} học viên được cập nhật điểm${r.matched > r.updated ? `, ${r.matched - r.updated} người chưa có điểm đôi trên DUPR` : ""}.`,
  };
}

/** Lấy điểm DUPR mới nhất NexusZone biết cho các DUPR ID của trung tâm. */
export async function syncDuprNow(): Promise<State> {
  await requirePerm("hoc-vien-sua");
  const n = await syncDuprFromNexusZone();
  if (n == null) return { message: "Chưa kết nối được NexusZone, bạn thử lại sau ít phút." };
  revalidateZones();
  return { ok: true, message: n ? `Đã cập nhật điểm cho ${n} học viên.` : "Chưa có điểm mới hơn cho học viên nào." };
}
