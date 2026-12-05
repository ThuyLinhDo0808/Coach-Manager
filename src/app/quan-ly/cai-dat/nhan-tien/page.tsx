import { redirect } from "next/navigation";

// Cài đặt › Thanh toán đã bỏ (chủ sản phẩm 05/12/2026): giao dịch ngân hàng xem ở Tài chính › Thu chi › Giao dịch ngân hàng.
// Tài khoản nhận tiền, SePay do Admin NexusZone làm trong phần mềm Admin. Giữ đường dẫn cũ để chuyển hướng.
export default function NhanTienPage() {
  redirect("/quan-ly/thu-chi?tab=ngan-hang");
}
