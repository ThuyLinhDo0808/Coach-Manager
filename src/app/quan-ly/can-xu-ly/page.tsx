import { redirect } from "next/navigation";

// Cần xử lý gộp vào trang Tổng quan (04/12/2026, chủ sản phẩm); giữ link cũ.
export default function OldCanXuLy() {
  redirect("/quan-ly#can-xu-ly");
}
