import { redirect } from "next/navigation";

// Trang "tạo mật khẩu" cũ cho người được mời: nay đội ngũ đăng nhập bằng tài khoản NexusZone do Admin NexusZone tạo.
export default function ThamGiaPage() {
  redirect("/dang-nhap");
}
