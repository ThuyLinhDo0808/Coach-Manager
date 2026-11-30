import { NextResponse, type NextRequest } from "next/server";
import { hasSupabase } from "@/lib/env";
import { publicClient } from "@/lib/supabase/public";

// Webhook SePay: mỗi khoản tiền vào tài khoản nhận học phí. Web không giữ khoá nào — chuyển nguyên khoá trong
// header (Authorization: Apikey …) và nội dung sang hàm sepay_receive; database so khoá với Supabase Vault,
// lưu giao dịch và khớp offer theo mã chuyển khoản (supabase/migrations/20261206000000_sepay.sql).
export async function POST(request: NextRequest) {
  if (!hasSupabase) return NextResponse.json({ success: false, error: "not_configured" }, { status: 503 });
  const auth = request.headers.get("authorization") ?? "";
  const key = auth.replace(/^\s*apikey\s+/i, "").trim();
  if (!key) return NextResponse.json({ success: false, error: "unauthorized" }, { status: 401 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, error: "bad_json" }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ success: false, error: "bad_json" }, { status: 400 });

  const { data, error } = await publicClient().rpc("sepay_receive", { p_key: key, p: body });
  if (error) {
    if (error.message.includes("unauthorized")) return NextResponse.json({ success: false, error: "unauthorized" }, { status: 401 });
    console.error("sepay_receive", error.message);
    return NextResponse.json({ success: false, error: "server_error" }, { status: 500 });
  }
  return NextResponse.json(data ?? { success: true });
}

export function GET() {
  return NextResponse.json({ success: false, error: "method_not_allowed" }, { status: 405 });
}
