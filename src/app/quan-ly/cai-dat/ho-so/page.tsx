import { redirect } from "next/navigation";

// "Hồ sơ trung tâm" / "Liên hệ & tuyển sinh" bỏ (05/12/2026): đang nhận học viên, Zalo, hotline nằm ở đầu trang Lịch tuyển sinh.
export default function HoSoPage() {
  redirect("/quan-ly/lich-tuyen-sinh");
}
