import { ContentView, type ContentParams } from "@/components/content/content-view";
import { requireOwner } from "@/lib/owner";
import { getAdminPosts, getCourseOptions } from "@/lib/settings-data";

export const metadata = { title: "Bài viết" };

// Bài viết đăng lên trang chủ / mục Bài viết của academy.nexuszone.vn (cùng các bài Admin NexusZone đăng trong phần mềm Admin).
export default async function BaiVietPage({ searchParams }: { searchParams: Promise<ContentParams> }) {
  const params = await searchParams;
  const session = await requireOwner();
  const [posts, courses] = await Promise.all([getAdminPosts(session.coach.id), getCourseOptions(session.coach.id)]);
  return <ContentView data={{ groups: [], videos: [], posts, reviews: [], courses }} params={params} only="bai-viet" />;
}
