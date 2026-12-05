import { headers } from "next/headers";
import { PageHead } from "@/components/admin-shell";
import { CopyButton } from "@/components/copy-button";
import { requirePerm } from "@/lib/auth";
import { ACADEMY_URL } from "@/lib/env";

export const metadata = { title: "Form & trang công khai" };

const PAGES = [
  { path: "/dang-ky", title: "Form đăng ký học thử", note: "Gửi cho người muốn học. Mỗi lần gửi tạo một nhu cầu ở cột Mới." },
  { path: `${ACADEMY_URL}`, title: "Trang NexusZone Academy", note: "Trang giới thiệu học viện (academy.nexuszone.vn)." },
  { path: `${ACADEMY_URL}/tuyen-sinh`, title: "Tuyển sinh", note: "Lớp đang tuyển, lịch, sân, số chỗ còn lại." },
  { path: `${ACADEMY_URL}/dao-tao`, title: "Khoá đào tạo & học phí", note: "Các khoá đang công khai." },
  { path: `${ACADEMY_URL}/gioi-thieu`, title: "Đội ngũ coach", note: "Giới thiệu học viện và đội ngũ." },
  { path: `${ACADEMY_URL}/bai-viet`, title: "Bài viết", note: "Bài viết đã đăng." },
];
const full = (origin: string, path: string) => (path.startsWith("http") ? path : `${origin}${path}`);

export default async function FormPage() {
  await requirePerm("tuyen-sinh");
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? ""}`;
  return (
    <>
      <PageHead icon="inbox" color="pink" title="Form & trang công khai" sub="Link để gửi cho học viên, gắn lên fanpage, TikTok, Zalo" />
      <div className="card">
        {PAGES.map((p, i) => (
          <div key={p.path} className={`flex flex-wrap items-center gap-3 py-3 ${i ? "divide-row" : ""}`}>
            <div className="min-w-[200px] flex-1">
              <b>{p.title}</b>
              <div className="text-[13px] text-faint">{p.note}</div>
              <div className="num mt-0.5 truncate text-[13px] text-navy">{full(origin, p.path)}</div>
            </div>
            <div className="flex gap-2">
              <a href={full(origin, p.path)} target="_blank" rel="noopener noreferrer" className="btn sm ghost">Mở</a>
              <CopyButton text={full(origin, p.path)} label="Sao chép link" />
            </div>
          </div>
        ))}
        <p className="mt-3 text-xs text-faint">Gắn link form với một khoá cụ thể bằng cách thêm <span className="num">?khoa=&lt;mã khoá&gt;</span>, ví dụ <span className="num">/dang-ky?khoa=lop-1-1</span>. Hotline trung tâm sửa ở Tuyển sinh › Lịch tuyển sinh; các khoá cho chọn trong form lấy từ Đào tạo › Chương trình học.</p>
      </div>
    </>
  );
}
