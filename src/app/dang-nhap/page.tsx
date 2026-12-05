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
  "co-dong": "Vai trò Cổ đông không dùng trang này nữa — tài chính Academy xem trong phần mềm NexusZone Admin.",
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
    if (home && !((loi === "chua-co-quyen" || loi === "co-dong") && home === "/quan-ly")) redirect(home);
  }
  const coach = await getCoach();
  const name = coach?.display_name ?? "Trung tâm pickleball";
  const error = loi ? ERRORS[loi] : acc?.onlyShareholder ? ERRORS["co-dong"] : acc ? ERRORS["chua-co-quyen"] : null;
  return (
    <main className="grid min-h-screen md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      <section className="hero flex flex-col justify-between gap-6 !rounded-none !px-5 !py-6 md:!px-12 md:!py-10">
        <Link href="/" className="logo text-white">
          <LogoMark name={name} url={coach?.avatar_url} />
          {name}
        </Link>
        <div className="max-w-[520px]">
          <div className="kicker">Học viên · Coach · Đội ngũ</div>
          <h2 className="big mt-2 !text-[40px] md:!text-[60px]">Vào sân</h2>
          <p className="muted mt-2 text-[15px]">Một tài khoản NexusZone cho mọi người ở trung tâm.</p>
          <ul className="mt-6 hidden gap-3 text-[14px] md:grid">
            {[
              ["Học viên", "lịch học, buổi còn lại, nhận xét của coach"],
              ["Coach", "lịch dạy, điểm danh, nhận xét sau buổi"],
              ["Đội ngũ", "tuyển sinh, lớp, tài chính, thống kê"],
            ].map(([who, what]) => (
              <li key={who} className="flex items-start gap-3">
                <span className="mt-1.5 size-2 flex-none rounded-full bg-lime" aria-hidden />
                <span><b className="text-white">{who}</b> <span className="muted">— {what}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <div className="muted hidden text-[12px] md:block">© {new Date().getFullYear()} {name}</div>
      </section>
      <section className="flex items-start justify-center px-4 py-8 md:items-center md:py-10">
        <div className="w-full max-w-[420px]">
          <div className="card" style={{ padding: 24 }}>
            <h1 className="text-[28px] font-semibold tracking-tight">Đăng nhập</h1>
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
        </div>
      </section>
    </main>
  );
}
