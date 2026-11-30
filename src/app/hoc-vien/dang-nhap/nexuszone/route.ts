import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { NEXUSZONE_WEB_URL } from "@/lib/env";

// Bắt đầu đăng nhập khu học viên bằng tài khoản NexusZone: chuyển sang trang xác nhận của NexusZone,
// kèm địa chỉ quay về và mã chống giả mạo (state, lưu trong cookie 10 phút).
export function GET(request: NextRequest) {
  const state = randomBytes(18).toString("base64url");
  const back = new URL("/hoc-vien/vao", request.nextUrl.origin).toString();
  const url = new URL("/p/academy-sso", NEXUSZONE_WEB_URL);
  url.searchParams.set("return", back);
  url.searchParams.set("state", state);
  const res = NextResponse.redirect(url);
  res.cookies.set("nz_sso_state", state, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", maxAge: 600, path: "/hoc-vien" });
  // Trang cần quay lại sau khi đăng nhập (chỉ trong khu học viên).
  const next = request.nextUrl.searchParams.get("tiep") ?? "";
  if (next.startsWith("/hoc-vien/") && !next.startsWith("//") && next.length <= 300) {
    res.cookies.set("nz_sso_next", next, { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", maxAge: 600, path: "/hoc-vien" });
  }
  return res;
}
