import { redirect } from "next/navigation";
import { zoneBase } from "@/lib/zone";

// Trang Lớp (hình thức lớp + bảng học phí) đã gộp vào Đào tạo › Chi phí đào tạo (03/12/2026).
export default async function LopPage() {
  redirect(`${await zoneBase()}/cai-dat/gia-day`);
}
