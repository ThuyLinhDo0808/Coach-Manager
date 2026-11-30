import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabase, SUPABASE_KEY, SUPABASE_URL } from "@/lib/env";

// Làm mới phiên đăng nhập, chặn sớm khu Coach / Quản lý / Học viên khi chưa đăng nhập,
// và gắn khu đang mở (x-zone) vào request để trang và server action biết đang ở khu nào.
// Quyền thật sự vẫn do RLS của Supabase quyết định.
export async function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-zone", request.nextUrl.pathname.startsWith("/coach") ? "coach" : "quan-ly");
  const next = () => NextResponse.next({ request: { headers } });
  if (!hasSupabase) return next();

  let response = next();
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        // Cookie mới phải tới được trang đang render (qua header cookie của request) và trình duyệt.
        headers.set("cookie", request.cookies.toString());
        response = next();
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  const path = request.nextUrl.pathname;
  const student = path === "/hoc-vien" || path.startsWith("/hoc-vien/");
  // Trang đăng nhập học viên và chỗ NexusZone chuyển về không cần phiên.
  if (student && (path.startsWith("/hoc-vien/dang-nhap") || path.startsWith("/hoc-vien/vao"))) return response;

  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    const url = request.nextUrl.clone();
    url.pathname = student ? "/hoc-vien/dang-nhap" : "/dang-nhap";
    url.search = "";
    // Khu học viên: nhớ trang đang mở (ví dụ trang điểm danh QR) để quay lại sau khi đăng nhập.
    if (student && path !== "/hoc-vien") url.searchParams.set("tiep", path + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = { matcher: ["/quan-ly/:path*", "/coach/:path*", "/hoc-vien/:path*"] };
