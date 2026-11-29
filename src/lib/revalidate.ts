import "server-only";
import { revalidatePath } from "next/cache";

/** Làm mới cả hai khu làm việc (Quản lý và Coach) sau khi dữ liệu đổi. */
export function revalidateZones() {
  revalidatePath("/quan-ly", "layout");
  revalidatePath("/coach", "layout");
}
