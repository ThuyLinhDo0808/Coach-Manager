"use server";

import { redirect } from "next/navigation";
import { hasSupabase } from "@/lib/env";
import { currentAccount, homeOf, safeNext } from "@/lib/home";
import { serverClient } from "@/lib/supabase/server";

/**
 * Bước cuối của đăng nhập: máy chủ NexusZone đã kiểm tra tên đăng nhập + mật khẩu và trả mã đăng nhập một lần của
 * web này; đổi mã lấy phiên (khoá công khai, verifyOtp) rồi đưa vào đúng khu theo tài khoản.
 */
export async function finishLogin(token: string, next: string | null): Promise<string | null> {
  if (!hasSupabase) return "Trang chưa nối cơ sở dữ liệu nên chưa đăng nhập được.";
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(token)) return "Lượt đăng nhập không hợp lệ, bạn thử lại.";
  const supabase = await serverClient();
  const { error } = await supabase.auth.verifyOtp({ type: "magiclink", token_hash: token });
  if (error) return "Lượt đăng nhập đã hết hạn, bạn thử lại.";
  const acc = await currentAccount();
  const back = safeNext(next);
  const home = homeOf(acc);
  redirect(back && acc?.student ? back : home ?? (acc?.onlyShareholder ? "/dang-nhap?loi=co-dong" : "/dang-nhap?loi=chua-co-quyen"));
}

export async function signOut() {
  const supabase = await serverClient();
  await supabase.auth.signOut();
  redirect("/dang-nhap");
}
