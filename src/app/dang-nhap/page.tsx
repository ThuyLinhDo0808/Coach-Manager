import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/public-shell";
import { getCoach } from "@/lib/data";
import { hasSupabase } from "@/lib/env";
import { serverClient } from "@/lib/supabase/server";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập đội ngũ", robots: { index: false } };

export default async function DangNhapPage({ searchParams }: { searchParams: Promise<{ loi?: string }> }) {
  const coach = await getCoach();
  const name = coach?.display_name ?? "Trung tâm pickleball";
  const { loi } = await searchParams;
  // Đã đăng nhập (bấm "Đăng nhập đội ngũ" lần sau): vào thẳng khu làm việc — /quan-ly tự chuyển coach sang /coach.
  if (hasSupabase && !loi) {
    const { data } = await (await serverClient()).auth.getClaims();
    if (data?.claims) redirect("/quan-ly");
  }
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col justify-center px-4 py-10">
      <Link href="/" className="logo mb-5 justify-center">
        <LogoMark name={name} url={coach?.avatar_url} />
        {name}
      </Link>
      <div className="card" style={{ padding: 24 }}>
        <h1 className="text-xl font-extrabold">Đăng nhập đội ngũ</h1>
        <p className="mt-1 mb-4 text-muted">Coach, trợ giảng và quản lý trung tâm. Đăng nhập xong tự vào đúng khu của bạn.</p>
        {loi === "chua-co-quyen" && (
          <div className="mb-3 rounded-[14px] bg-warnbg px-4 py-3 text-[13px] font-medium text-warn" role="alert">
            Tài khoản này chưa được thêm vào đội của trung tâm. Nhờ Team Leader thêm rồi đăng nhập lại.
          </div>
        )}
        <LoginForm />
        <p className="mt-4 text-center text-[13px] text-muted">
          Được mời vào đội?{" "}
          <Link href="/tham-gia" className="font-semibold text-ink underline underline-offset-2">
            Tạo mật khẩu
          </Link>
        </p>
      </div>
      <p className="mt-4 text-center text-[13px] text-muted">
        Bạn là học viên?{" "}
        <Link href="/hoc-vien/dang-nhap" className="font-semibold text-ink underline underline-offset-2">
          Vào khu học viên
        </Link>
      </p>
    </main>
  );
}
