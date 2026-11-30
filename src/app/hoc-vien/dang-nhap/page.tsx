import { redirect } from "next/navigation";

// Trang đăng nhập học viên cũ: nay dùng chung một cửa đăng nhập /dang-nhap (giữ đường dẫn cho link cũ).
export default async function HocVienDangNhapPage({ searchParams }: { searchParams: Promise<{ loi?: string; tiep?: string }> }) {
  const { loi, tiep } = await searchParams;
  const q = new URLSearchParams();
  if (loi) q.set("loi", loi);
  if (tiep) q.set("tiep", tiep);
  redirect(`/dang-nhap${q.size ? `?${q}` : ""}`);
}
