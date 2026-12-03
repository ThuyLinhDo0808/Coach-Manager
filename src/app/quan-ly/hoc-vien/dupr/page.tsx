import { redirect } from "next/navigation";
import { requirePerm } from "@/lib/auth";

/** Trang DUPR học viên đã bỏ (03/12/2026): web không còn hiển thị DUPR — chuyển về danh sách học viên. */
export default async function DuprGone() {
  const session = await requirePerm("hoc-vien-sua");
  redirect(`${session.base}/hoc-vien`);
}
