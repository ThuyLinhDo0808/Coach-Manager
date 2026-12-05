import type { NextConfig } from "next";

// Trang giới thiệu cũ của web này chuyển sang academy.nexuszone.vn (nơi duy nhất khách tìm hiểu). Giữ lại ở đây:
// hồ sơ từng coach /doi-ngu/<mã>, /dang-ky, /thanh-toan, /dang-nhap, khu học viên / Coach / Quản lý.
const ACADEMY = (process.env.NEXT_PUBLIC_ACADEMY_URL || "https://academy.nexuszone.vn").replace(/\/+$/, "");
const TO_ACADEMY: [string, string][] = [
  ["/", "/"],
  ["/doi-ngu", "/gioi-thieu"],
  ["/khoa-hoc", "/dao-tao"],
  ["/khoa-hoc/:slug", "/dao-tao/:slug"],
  ["/bai-viet", "/bai-viet"],
  ["/bai-viet/:slug", "/bai-viet/:slug"],
  ["/danh-gia", "/gioi-thieu"],
  ["/video", "/bai-viet"],
  ["/lich-san", "/tuyen-sinh"],
];

// Không bật cacheComponents: trang công khai dùng `revalidate` theo route,
// khu quản lý luôn động (đọc cookie đăng nhập).
const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Ảnh tải lên qua server action (đã nén ở trình duyệt; ảnh chứng từ tối đa 4 MB).
  experimental: {
    serverActions: { bodySizeLimit: "4mb" },
  },
  // Tạm thời (307): đổi trang đích sau này không bị trình duyệt nhớ.
  async redirects() {
    return [
      ...TO_ACADEMY.map(([source, to]) => ({ source, destination: `${ACADEMY}${to === "/" ? "" : to}`, permanent: false })),
      // Đường đăng nhập học viên cũ qua NexusZone (bỏ 05/12/2026): mọi người đăng nhập ở /dang-nhap.
      { source: "/hoc-vien/vao", destination: "/dang-nhap", permanent: false },
      { source: "/hoc-vien/dang-nhap/nexuszone", destination: "/dang-nhap", permanent: false },
      // Lịch rảnh 1-1 cũ (bỏ 05/12/2026): giờ trống xem trên lưới Lịch dạy.
      { source: "/quan-ly/lich-day/gio-ranh", destination: "/quan-ly/lich-day", permanent: false },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "i.ytimg.com" },
      { protocol: "https", hostname: "*.supabase.co" },
    ],
  },
};

export default nextConfig;
