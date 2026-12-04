import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_KEY, SUPABASE_SCHEMA, SUPABASE_URL, hasSupabase } from "@/lib/env";

// NexusZone chuyển về đây sau khi người chơi đồng ý: ?token=<link đăng nhập một lần>&state=<mã lúc đi>.
// Đổi link lấy phiên bằng khoá công khai (verifyOtp); web không giữ khoá máy chủ nào.
export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const fail = (loi: string) => {
    const res = NextResponse.redirect(new URL(`/dang-nhap?loi=${loi}`, request.nextUrl.origin));
    res.cookies.delete({ name: "nz_sso_state", path: "/hoc-vien" });
    return res;
  };
  if (!hasSupabase) return fail("chua-ket-noi");
  if (sp.get("loi")) return fail(sp.get("loi") === "huy" ? "huy" : "nexuszone");
  const token = sp.get("token") ?? "";
  const state = sp.get("state") ?? "";
  if (!token || !state || state !== request.cookies.get("nz_sso_state")?.value) return fail("het-han");

  // Cookie phiên ghi thẳng vào câu trả lời chuyển hướng.
  const pending: { name: string; value: string; options: Record<string, unknown> }[] = [];
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    db: { schema: SUPABASE_SCHEMA },
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => void pending.push(...list),
    },
  });
  const { error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: token });
  if (error) {
    console.error("hoc-vien/vao", error.message);
    return fail("het-han");
  }
  const next = request.cookies.get("nz_sso_next")?.value ?? "";
  // Không có trang cần quay lại: trang đăng nhập xem tài khoản rồi đưa vào đúng khu (đội ngũ / học viên).
  const target = next.startsWith("/hoc-vien/") && !next.startsWith("//") ? next : "/dang-nhap";
  const res = NextResponse.redirect(new URL(target, request.nextUrl.origin));
  for (const c of pending) res.cookies.set(c.name, c.value, c.options);
  res.cookies.delete({ name: "nz_sso_state", path: "/hoc-vien" });
  res.cookies.delete({ name: "nz_sso_next", path: "/hoc-vien" });
  return res;
}
