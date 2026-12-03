import Link from "next/link";
import { Icon } from "@/components/icon";

/**
 * Popup mở bằng tham số trên địa chỉ (?dd=…, ?sua=…): không cần JavaScript, bấm nền mờ hoặc nút × để đóng (về `closeHref`).
 * Dùng cho trang khoá học (03/12/2026): điểm danh, sửa buổi, thêm học viên… không phải sang trang khác.
 */
export function Popup({ title, sub, closeHref, width = 600, children }: { title: React.ReactNode; sub?: React.ReactNode; closeHref: string; width?: number; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-[60] grid place-items-center p-2 md:p-4" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
      <Link href={closeHref} scroll={false} className="absolute inset-0 bg-[rgba(11,31,63,0.35)]" aria-label="Đóng" tabIndex={-1} />
      <div className="sheet relative" style={{ width: `min(${width}px, calc(100vw - 16px))` }}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[19px] font-semibold">{title}</h2>
            {sub && <p className="sub mt-0.5">{sub}</p>}
          </div>
          <Link href={closeHref} scroll={false} className="iconbtn flex-none" aria-label="Đóng">
            <Icon name="x" size={16} />
          </Link>
        </div>
        {children}
      </div>
    </div>
  );
}
