/**
 * Các môn của NexusZone Academy (04/12/2026) — cùng mã với danh sách môn của NexusZone Play
 * (`web/lib/sports.js` bên pickleball-manager), để trang academy.nexuszone.vn chia khu theo môn.
 * Dữ liệu cũ mặc định là pickleball. Thêm / đổi mã môn thì sửa cả ràng buộc trong migration
 * `20261227000000_sports.sql` và bên pickleball-manager.
 */
export const SPORTS = [
  { key: "pickleball", label: "Pickleball" },
  { key: "badminton", label: "Cầu lông" },
  { key: "table_tennis", label: "Bóng bàn" },
  { key: "tennis", label: "Tennis" },
  { key: "football", label: "Bóng đá" },
  { key: "volleyball", label: "Bóng chuyền" },
  { key: "basketball", label: "Bóng rổ" },
  { key: "padel", label: "Padel" },
] as const;

export type SportKey = (typeof SPORTS)[number]["key"];
export const SPORT_KEYS = SPORTS.map((s) => s.key) as unknown as [SportKey, ...SportKey[]];
export const sportLabel = (k: string | null | undefined) => SPORTS.find((s) => s.key === k)?.label ?? "Pickleball";
