import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/public-shell";
import { getCoach } from "@/lib/data";
import { currentAccount, homeOf, safeNext } from "@/lib/home";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Đăng nhập", robots: { index: false } };

const ERRORS: Record<string, string> = {
  "chua-co-quyen": "Tài khoản này chưa được thêm vào đội của trung tâm. Nhờ Team Leader thêm rồi đăng nhập lại.",
  "het-han": "Lượt đăng nhập đã hết hạn hoặc không hợp lệ. Bạn bấm đăng nhập lại nhé.",
  huy: "Bạn đã huỷ đăng nhập.",
  nexuszone: "NexusZone chưa cho đăng nhập được lúc này. Bạn thử lại sau ít phút.",
  "chua-ket-noi": "Trang chưa nối cơ sở dữ liệu nên chưa đăng nhập được.",
};

/**
 * Một cửa đăng nhập cho mọi người. Đăng nhập xong web xem tài khoản rồi tự đưa vào đúng khu:
 * đội ngũ → khu làm việc (Quản lý / Coach), học viên (tài khoản NexusZone) → khu học viên.
 */
export default async function DangNhapPage({ searchParams }: { searchParams: Promise<{ loi?: string; tiep?: string }> }) {
  const { loi, tiep } = await searchParams;
  const next = safeNext(tiep);
  const acc = await currentAccount();
  if (acc) {
    const home = homeOf(acc);
    // Trang cần quay lại (ví dụ điểm danh QR) đi trước; "chưa có quyền" ở khu làm việc thì không vòng lại đó.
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
        <p className="mt-1 mb-4 text-muted">Học viên, coach và đội ngũ trung tâm. Đăng nhập xong web tự đưa bạn vào đúng khu của mình.</p>
        {error && (
          <div className="mb-3 rounded-[14px] bg-warnbg px-4 py-3 text-[13px] font-medium text-warn" role="alert">
            {error}
          </div>
        )}
        {/* Link thường (không prefetch): route này chuyển sang NexusZone. */}
        <a href={`/hoc-vien/dang-nhap/nexuszone${next ? `?tiep=${encodeURIComponent(next)}` : ""}`} className="btn primary w-full" style={{ minHeight: 48 }}>
          Đăng nhập bằng tài khoản NexusZone
        </a>
        <ul className="mt-3 grid gap-1.5 text-[13px] text-muted">
          <li>• Dùng chung tài khoản NexusZone (như trên app NexusZone). Chưa có thì tạo ở bước tiếp theo, mất khoảng 1 phút.</li>
          <li>• Coach dùng email NexusZone trùng email được mời vào đội thì vào thẳng khu làm việc.</li>
        </ul>
        <div className="my-5 flex items-center gap-3 text-[13px] text-faint">
          <span className="h-px flex-1 bg-line" />
          hoặc đội ngũ đăng nhập bằng email
          <span className="h-px flex-1 bg-line" />
        </div>
        <LoginForm />
        <p className="mt-4 text-center text-[13px] text-muted">
          Được mời vào đội?{" "}
          <Link href="/tham-gia" className="font-semibold text-ink underline underline-offset-2">
            Tạo mật khẩu
          </Link>
        </p>
      </div>
      <p className="mt-4 text-center text-[13px] text-muted">
        Chưa là học viên?{" "}
        <Link href="/dang-ky" className="font-semibold text-ink underline underline-offset-2">
          Đăng ký học thử
        </Link>
      </p>
    </main>
  );
}
