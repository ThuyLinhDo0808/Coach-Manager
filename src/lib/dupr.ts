/**
 * DUPR ID và file thành viên club DUPR (dupr.com → club → Members → Export CSV).
 * Database lưu file ở bảng dupr_roster và cập nhật học viên cùng ID (import_dupr_roster).
 */

const ID_RE = /^[A-Z0-9]{4,10}$/;

/** "yn9n0g " → "YN9N0G"; trống → null; sai dạng → undefined. */
export function cleanDuprId(raw: unknown): string | null | undefined {
  const v = String(raw ?? "").replace(/\s/g, "").toUpperCase();
  if (!v) return null;
  return ID_RE.test(v) ? v : undefined;
}

export type RosterRow = {
  dupr_id: string;
  name: string;
  doubles: number | null;
  doubles_rel: number | null;
  singles: number | null;
  singles_rel: number | null;
};

/** CSV theo RFC 4180: ô trong ngoặc kép, "" trong ngoặc, dấu phẩy / xuống dòng trong ngoặc. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const s = String(text || "").replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x !== "")) rows.push(row);
  return rows;
}

const rating = (v: string | undefined): number | null => {
  const n = Number(v);
  return v == null || v.trim() === "" || /^NR$/i.test(v.trim()) || !Number.isFinite(n) || n <= 0 ? null : Math.round(n * 1000) / 1000;
};
const reliability = (v: string | undefined): number | null => {
  if (v == null || v.trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null;
};

/**
 * File thành viên club DUPR: các cột duprId, name, singles, singlesReliability, doubles, doublesReliability…
 * (email / SĐT trong file bị che, bỏ qua). Trả lỗi bằng chữ khi không phải file đúng.
 */
export function parseRoster(text: string): { rows: RosterRow[]; duplicates: number } | { error: string } {
  const rows = parseCsv(text);
  if (!rows.length) return { error: "File trống." };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => head.indexOf(name.toLowerCase());
  const at = { id: col("duprId"), name: col("name"), s: col("singles"), sr: col("singlesReliability"), d: col("doubles"), dr: col("doublesReliability") };
  if (at.id < 0 || at.d < 0) return { error: "Đây không phải file thành viên club DUPR (cần cột duprId và doubles)." };
  const out: RosterRow[] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  for (const r of rows.slice(1)) {
    const id = cleanDuprId(r[at.id]);
    if (!id) continue;
    if (seen.has(id)) {
      duplicates++;
      continue;
    }
    seen.add(id);
    out.push({
      dupr_id: id,
      name: at.name >= 0 ? String(r[at.name] || "").trim().slice(0, 80) : "",
      doubles: rating(r[at.d]),
      doubles_rel: at.dr >= 0 ? reliability(r[at.dr]) : null,
      singles: at.s >= 0 ? rating(r[at.s]) : null,
      singles_rel: at.sr >= 0 ? reliability(r[at.sr]) : null,
    });
  }
  if (!out.length) return { error: "Không thấy DUPR ID nào trong file." };
  if (out.length > 5000) return { error: "Mỗi lần nhập tối đa 5000 thành viên." };
  return { rows: out, duplicates };
}
