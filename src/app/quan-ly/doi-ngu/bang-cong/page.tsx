import { redirect } from "next/navigation";

// Bảng công chuyển sang Tài chính › Bảng lương (04/12/2026); giữ link cũ.
export default async function OldBangCong({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const { thang } = await searchParams;
  redirect(`/quan-ly/tai-chinh/bang-cong${thang ? `?thang=${encodeURIComponent(thang)}` : ""}`);
}
