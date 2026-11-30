import type { Metadata } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/public-shell";
import { getCoach } from "@/lib/data";

export const metadata: Metadata = { title: "Đăng nhập học viên", robots: { index: false } };

const ERRORS: Record<string, string> = {
  "het-han": "Lượt đăng nhập đã hết hạn hoặc không hợp lệ. Bạn bấm đăng nhập lại nhé.",
  huy: "Bạn đã huỷ đăng nhập.",
  nexuszone: "NexusZone chưa cho đăng nhập được lúc này. Bạn thử lại sau ít phút.",
  "chua-ket-noi": "Trang chưa nối cơ sở dữ liệu nên chưa đăng nhập được.",
};

export default async function HocVienDangNhapPage({ searchParams }: { searchParams: Promise<{ loi?: string; tiep?: string }> }) {
  const coach = await getCoach();
  const name = coach?.display_name ?? "Trung tâm pickleball";
  const { loi, tiep } = await searchParams;
  const next = tiep && tiep.startsWith("/hoc-vien/") && !tiep.startsWith("//") ? tiep : null;
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col justify-center px-4 py-10">
      <Link href="/" className="logo mb-5 justify-center">
        <LogoMark name={name} url={coach?.avatar_url} />
        {name}
      </Link>
      <div className="card" style={{ padding: 24 }}>
        <h1 className="text-xl font-extrabold">Khu học viên</h1>
        <p className="mt-1 mb-4 text-muted">Xem lịch học, số buổi còn lại, nhận xét của coach, tiến độ kỹ năng, video bài học và báo nghỉ.</p>
        {loi && ERRORS[loi] && (
          <div className="mb-3 rounded-[14px] bg-warnbg px-4 py-3 text-[13px] font-medium text-warn" role="alert">
            {ERRORS[loi]}
          </div>
        )}
        {/* Link thường (không prefetch): route này chuyển sang NexusZone. */}
        <a href={`/hoc-vien/dang-nhap/nexuszone${next ? `?tiep=${encodeURIComponent(next)}` : ""}`} className="btn primary w-full" style={{ minHeight: 48 }}>
          Đăng nhập bằng tài khoản NexusZone
        </a>
        <ul className="mt-4 grid gap-1.5 text-[13px] text-muted">
          <li>• Dùng chung tài khoản NexusZone (email / tên đăng nhập và mật khẩu như trên app NexusZone).</li>
          <li>• Chưa có tài khoản? Bạn tạo ở bước tiếp theo, mất khoảng 1 phút.</li>
          <li>• Lần đầu: nhập mã liên kết trung tâm gửi để thấy lịch học của mình.</li>
        </ul>
      </div>
      <p className="mt-4 text-center text-[13px] text-muted">
        Bạn là coach hoặc nhân viên trung tâm?{" "}
        <Link href="/dang-nhap" className="font-semibold text-ink underline underline-offset-2">
          Đăng nhập đội ngũ
        </Link>
      </p>
    </main>
  );
}
