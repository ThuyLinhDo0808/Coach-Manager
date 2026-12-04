import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabase, MAINTENANCE, SUPABASE_KEY, SUPABASE_SCHEMA, SUPABASE_URL } from "@/lib/env";

// Làm mới phiên đăng nhập, chặn sớm khu Coach / Quản lý / Học viên khi chưa đăng nhập,
// và gắn khu đang mở (x-zone) vào request để trang và server action biết đang ở khu nào.
// Quyền thật sự vẫn do RLS của Supabase quyết định.
export async function proxy(request: NextRequest) {
  if (MAINTENANCE) return maintenance();
  const p = request.nextUrl.pathname;
  // Ngoài ba khu cần đăng nhập, proxy chỉ có việc hiện trang bảo trì.
  if (!ZONES.some((z) => p === z || p.startsWith(z + "/"))) return NextResponse.next();
  const headers = new Headers(request.headers);
  headers.set("x-zone", request.nextUrl.pathname.startsWith("/coach") ? "coach" : "quan-ly");
  const next = () => NextResponse.next({ request: { headers } });
  if (!hasSupabase) return next();

  let response = next();
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    db: { schema: SUPABASE_SCHEMA },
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
    url.pathname = "/dang-nhap";
    url.search = "";
    // Khu học viên: nhớ trang đang mở (ví dụ trang điểm danh QR) để quay lại sau khi đăng nhập.
    if (student && path !== "/hoc-vien") url.searchParams.set("tiep", path + request.nextUrl.search);
    return NextResponse.redirect(url);
  }
  return response;
}

const ZONES = ["/quan-ly", "/coach", "/hoc-vien"];

/** Trang "đang nâng cấp" (MAINTENANCE=1): chặn mọi trang, form và server action trong lúc chuyển dữ liệu. */
function maintenance() {
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Đang nâng cấp — NexusZone Academy</title></head>
<body style="margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0B1F3F;color:#fff;font-family:system-ui,'Segoe UI',sans-serif;text-align:center;padding:24px">
<main style="max-width:520px"><p style="display:inline-block;background:#B6F03B;color:#0B1F3F;border-radius:99px;padding:4px 14px;font-weight:700;font-size:13px;margin:0 0 16px">Bảo trì</p>
<h1 style="font-size:28px;margin:0 0 12px">Đang nâng cấp dữ liệu</h1>
<p style="color:#c9d3e6;line-height:1.6;margin:0">NexusZone Academy tạm ngừng trong ít phút. Dữ liệu lớp, học viên, thu chi được giữ nguyên. Khi mở lại, bạn đăng nhập lại một lần.</p></main></body></html>`;
  return new NextResponse(html, { status: 503, headers: { "content-type": "text/html; charset=utf-8", "retry-after": "1800", "cache-control": "no-store" } });
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|webp|svg|gif|ico|css|js|woff2?)$).*)"] };
