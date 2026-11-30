import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/public-shell";
import { getCoach } from "@/lib/data";
import { NEXUSZONE_API_URL, NEXUSZONE_WEB_URL, TURNSTILE_SITE_KEY } from "@/lib/env";
import { currentAccount, homeOf, safeNext } from "@/lib/home";
import { NzLoginForm } from "./nz-login-form";

export const metadata: Metadata = { title: "Đăng nhập", robots: { index: false } };

const ERRORS: Record<string, string> = {
  "chua-co-quyen": "Tài khoản này chưa được thêm vào đội của trung tâm. Nhờ Admin NexusZone thêm rồi đăng nhập lại.",
  "het-han": "Lượt đăng nhập đã hết hạn hoặc không hợp lệ. Bạn đăng nhập lại nhé.",
  huy: "Bạn đã huỷ đăng nhập.",
  nexuszone: "NexusZone chưa cho đăng nhập được lúc này. Bạn thử lại sau ít phút.",
  "chua-ket-noi": "Trang chưa nối cơ sở dữ liệu nên chưa đăng nhập được.",
};

/**
 * Một cửa, một cách đăng nhập: tên đăng nhập (hoặc email) + mật khẩu NexusZone. Web xem tài khoản rồi đưa vào đúng
 * khu: đội ngũ (tài khoản do Admin NexusZone tạo / thêm) → khu làm việc (Quản lý / Coach), còn lại → khu học viên.
 */
export default async function DangNhapPage({ searchParams }: { searchParams: Promise<{ loi?: string; tiep?: string }> }) {
  const { loi, tiep } = await searchParams;
  const next = safeNext(tiep);
  const acc = await currentAccount();
  if (acc) {
    const home = homeOf(acc);
    if (next && acc.student) redirect(next);
    if (home && !(loi === "chua-co-quyen" && home === "/quan-ly")) redirect(home);
  }
  const coach = await getCoach();
  const name = coach?.display_name ?? "Trung tâm pickleball";
  const error = loi ? ERRORS[loi] : acc ? ERRORS["chua-co-quyen"] : null;
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col justify-center px-4 py-10">
      <Link href="/" className="logo mb-5 justify-center">
        <LogoMark name={name} url={coach?.avatar_url} />
        {name}
      </Link>
      <div className="card" style={{ padding: 24 }}>
        <h1 className="text-xl font-extrabold">Đăng nhập</h1>
        <p className="mt-1 mb-4 text-muted">Dùng tài khoản NexusZone. Đăng nhập xong web tự đưa bạn vào đúng khu của mình.</p>
        {error && (
          <div className="mb-3 rounded-[14px] bg-warnbg px-4 py-3 text-[13px] font-medium text-warn" role="alert">
            {error}
          </div>
        )}
        <NzLoginForm apiUrl={NEXUSZONE_API_URL} siteKey={TURNSTILE_SITE_KEY} next={next} forgotUrl={`${NEXUSZONE_WEB_URL}/sign-in?mode=forgot`} />
      </div>
      <p className="mt-4 text-center text-[13px] text-muted">
        Chưa có tài khoản NexusZone?{" "}
        <a href={`${NEXUSZONE_WEB_URL}/sign-in?mode=signUp`} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink underline underline-offset-2">
          Tạo tài khoản
        </a>
      </p>
    </main>
  );
}
