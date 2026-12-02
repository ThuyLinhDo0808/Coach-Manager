import { NextResponse } from "next/server";
import { getPortal, getProgress, getThreads, requireStudent } from "@/lib/student";

export const dynamic = "force-dynamic";

/** Tải dữ liệu của tôi (mẫu Tutelo "Export data"): hồ sơ, gói, lịch, nhận xét, tiến trình, danh sách trò chuyện — dạng JSON. */
export async function GET() {
  const me = await requireStudent();
  const [centers, progress, threads] = await Promise.all([getPortal(), getProgress(), getThreads()]);
  const body = JSON.stringify({ exported_at: new Date().toISOString(), account: { email: me.email, name: me.name }, centers, progress, threads }, null, 2);
  return new NextResponse(body, {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="du-lieu-hoc-vien.json"`,
      "cache-control": "no-store",
    },
  });
}
