import { redirect } from "next/navigation";

// Bỏ "lịch rảnh" (chủ sản phẩm 05/12/2026): giờ trống của coach = khung giờ dạy − khoá lịch − buổi đang dạy, xem trên lưới Lịch dạy.
export default function OldFreeSlots() {
  redirect("/quan-ly/lich-day");
}
