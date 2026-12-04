import { redirect } from "next/navigation";

// Cần xử lý thành popup ở trang Tổng quan (nút chuông cạnh Thêm nhu cầu) (04/12/2026, chủ sản phẩm); giữ link cũ.
export default function OldCanXuLy() {
  redirect("/quan-ly?viec=1");
}
