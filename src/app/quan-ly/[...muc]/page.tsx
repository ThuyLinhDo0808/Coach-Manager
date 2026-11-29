import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { zoneBase } from "@/lib/zone";

// Đường dẫn không có trong khu (dùng chung cho /quan-ly và /coach) (ví dụ link cũ đã đổi chỗ).
export default async function KhongCoTrang() {
  const Z = await zoneBase();
  return (
    <>
      <PageHead icon="info" color="slate" title="Không có trang này" sub="Có thể trang đã chuyển chỗ trong menu mới" />
      <div className="card">
        <p className="text-muted">Bạn chọn lại mục cần mở ở menu bên trái (trên điện thoại: nút Thêm ở thanh dưới).</p>
        <Link href={`${Z}`} className="btn navy mt-4">Về Tổng quan</Link>
      </div>
    </>
  );
}
