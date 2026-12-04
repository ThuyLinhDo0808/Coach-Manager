import { redirect } from "next/navigation";

/** Mục cũ: nay lọc trong Đội ngũ › Danh sách. */
export default function Page() {
  redirect("/quan-ly/doi-ngu?vai=tro-giang");
}
