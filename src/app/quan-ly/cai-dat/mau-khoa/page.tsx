import { CoursesView } from "@/components/settings/courses-view";
import { requireOwner } from "@/lib/owner";
import { getCourseTemplates } from "@/lib/settings-data";

export const metadata = { title: "Chương trình học" };

/** Đào tạo › Chương trình học (05/12/2026 đổi tên từ "Khoá học" — khoá mẫu; "Khoá học" là lớp thật ở Lịch): thông tin từng chương trình để hiển thị trên trang chủ Academy. */
export default async function MauKhoaPage({ searchParams }: { searchParams: Promise<{ id?: string; moi?: string }> }) {
  const { id, moi } = await searchParams;
  const session = await requireOwner();
  const courses = await getCourseTemplates(session.coach.id);
  return <CoursesView courses={courses} selectedId={id} isNew={Boolean(moi)} />;
}
