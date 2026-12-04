import { redirect } from "next/navigation";

// Bảng trợ giảng (mức trả, đã chuyển) chỉ dành cho Quản lý đào tạo ở khu Quản lý (04/12/2026, chủ sản phẩm).
// Người trợ giảng xem phần tiền của mình ở Thu nhập của tôi.
export default function Page() {
  redirect("/coach/thu-nhap");
}
