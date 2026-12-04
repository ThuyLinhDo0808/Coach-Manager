import { redirect } from "next/navigation";

// "Hồ sơ trung tâm" bỏ (05/12/2026): việc đang tuyển sinh bật / tắt trong từng bài ở Tuyển sinh › Lịch tuyển sinh.
export default function HoSoPage() {
  redirect("/quan-ly/lich-tuyen-sinh");
}
