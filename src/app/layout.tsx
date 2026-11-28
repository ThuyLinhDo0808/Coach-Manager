import type { Metadata, Viewport } from "next";
import { getCoach } from "@/lib/data";
import "./globals.css";

// Tên và mô tả lấy từ hồ sơ trung tâm (bảng coaches), không viết cứng.
export async function generateMetadata(): Promise<Metadata> {
  const coach = await getCoach();
  const name = coach?.display_name ?? "Trung tâm pickleball";
  return {
    title: { default: coach?.tagline ? `${name} — ${coach.tagline}` : name, template: `%s · ${name}` },
    description: coach?.tagline ?? "Khoá học pickleball, đội ngũ coach, lịch lớp và sân dạy.",
  };
}

export const viewport: Viewport = {
  themeColor: "#0f1d3a",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className="h-full antialiased">
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
