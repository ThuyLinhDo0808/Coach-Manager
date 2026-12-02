"use server";

import { revalidatePath } from "next/cache";
import { currentAccessToken } from "@/lib/nexuszone-dupr";
import { revalidateZones } from "@/lib/revalidate";

/** Mã phiên của chính người đang đăng nhập — trình duyệt dùng để gọi máy chủ NexusZone lấy điểm DUPR. */
export async function duprToken(): Promise<string | null> {
  return currentAccessToken();
}

/** Làm mới các trang sau khi máy chủ NexusZone đã ghi điểm mới. */
export async function duprRefreshed() {
  revalidateZones();
  revalidatePath("/hoc-vien", "layout");
}
