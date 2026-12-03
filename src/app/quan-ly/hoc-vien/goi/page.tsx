import { redirect } from "next/navigation";
import { requirePerm } from "@/lib/auth";

/** Trang Gói đã mua đã bỏ (03/12/2026): gói của từng học viên xem ở hồ sơ học viên / trang khoá học — chuyển về danh sách học viên. */
export default async function GoiGone() {
  const session = await requirePerm("hoc-vien");
  redirect(`${session.base}/hoc-vien`);
}
