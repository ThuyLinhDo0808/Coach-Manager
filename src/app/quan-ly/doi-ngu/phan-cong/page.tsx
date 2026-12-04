import { redirect } from "next/navigation";

// Phân công khoá bỏ 04/12/2026 (chủ sản phẩm): coach phụ trách từng buổi (dạy thay) đổi ngay ở trang khoá học,
// coach chính / trợ giảng / giáo án của khoá đổi trong popup "Thông tin khoá học". Giữ link cũ.
export default function OldPhanCong() {
  redirect("/quan-ly/khoa-hoc");
}
