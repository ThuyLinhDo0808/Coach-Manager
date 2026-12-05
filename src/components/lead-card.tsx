import Link from "next/link";
import { dmy, vnDate, vnTime } from "@/lib/time";
import { availabilityText } from "@/lib/labels";
import { ageText, isOverdue } from "@/lib/leads";
import type { Lead } from "@/lib/types";
import { SHOW_PERSONAL } from "@/lib/privacy";

/** Buổi học thử của một nhu cầu (class_sessions kind = hoc-thu). */
export type Trial = { id: string; lead_id: string | null; starts_at: string; venue_id: string | null; status: "du-kien" | "da-day" | "huy"; trial_fee_paid?: number | null };

/** Nhãn học thử trên thẻ: lịch sắp tới / chờ xác nhận / đã học / không đến. */
export function trialTag(t: Trial | undefined): { text: string; short: string; cls: string } | null {
  if (!t) return null;
  const when = `${dmy(vnDate(t.starts_at))} · ${vnTime(t.starts_at)}`;
  if (t.status === "da-day") return { text: "Đã học thử", short: "Đã học xong", cls: "good" };
  if (t.status === "huy") return { text: "Không đến học thử", short: "Không đến", cls: "bad" };
  return new Date(t.starts_at).getTime() > Date.now()
    ? { text: `Học thử ${when}`, short: "Đã xếp lịch", cls: "warn" }
    : { text: "Chờ xác nhận học thử", short: "Chờ xác nhận", cls: "warn" };
}

/**
 * Thẻ nhu cầu trên bảng (03/12/2026, làm gọn): tên + thời gian (đỏ khi quá 24 giờ chưa gọi) · khoá & giờ rảnh ·
 * một dòng trạng thái nhỏ (học thử / nhắc lại / lý do không thành). Không dùng nhiều viên màu.
 */
export function LeadCard({ lead, courseTitle, href, selected, trial }: { lead: Lead; courseTitle?: string; assignee?: string | null; href: string; selected?: boolean; trial?: Trial }) {
  const tag = trialTag(trial);
  const overdue = isOverdue(lead);
  const avail = availabilityText(lead.availability);
  const meta = [courseTitle, avail].filter(Boolean).join(" · ");
  const note =
    lead.status === "khong-thanh" && lead.lost_reason
      ? { text: lead.lost_reason, cls: "text-faint" }
      : tag
        ? { text: tag.text, cls: tag.cls === "good" ? "text-good" : tag.cls === "bad" ? "text-bad" : "text-[#b45309]" }
        : lead.remind_on
          ? { text: `Nhắc lại ${lead.remind_on.slice(5).split("-").reverse().join("/")}`, cls: "text-muted" }
          : null;
  return (
    <Link
      href={href}
      scroll={false}
      className="mb-2 block rounded-[12px] bg-[var(--color-soft)] px-3 py-2.5 transition-colors last:mb-0 hover:bg-[var(--color-hover)]"
      style={{ boxShadow: selected ? "inset 0 0 0 2px var(--color-navy)" : undefined }}
      title={overdue ? "Quá 24 giờ chưa liên hệ" : undefined}
    >
      <div className="flex items-baseline justify-between gap-2">
        <b className="min-w-0 truncate text-[14px] font-semibold">
          {lead.full_name}
          {lead.for_whom === "con" ? " (con)" : ""}
        </b>
        <span className={`flex-none text-[12px] ${overdue ? "font-semibold text-bad" : "text-faint"}`}>{ageText(lead.created_at)}</span>
      </div>
      {meta && <div className="truncate text-[12.5px] text-faint">{meta}</div>}
      {note && (
        <div className={`mt-1 flex items-center gap-1.5 truncate text-[12px] font-medium ${note.cls}`}>
          <i className="size-1.5 flex-none rounded-full bg-current" />
          <span className="truncate">{note.text}</span>
        </div>
      )}
    </Link>
  );
}

/** Cột của bảng nhu cầu (máy tính) — dùng chung cho dòng tiêu đề và từng dòng. */
export const LEAD_COLS = "grid grid-cols-[minmax(0,1.4fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,1.4fr)_minmax(0,0.9fr)_minmax(0,1.3fr)_76px] items-center gap-3";

/**
 * Một dòng nhu cầu trong bảng của từng trạng thái (04/12/2026, chủ sản phẩm: mỗi trạng thái một bảng riêng, rộng cả trang —
 * thay cho 5 cột Kanban hẹp). Bấm cả dòng để mở chi tiết.
 */
export function LeadRow({ lead, courseTitle, assignee, href, selected, trial }: { lead: Lead; courseTitle?: string; assignee?: string | null; href: string; selected?: boolean; trial?: Trial }) {
  const tag = trialTag(trial);
  const overdue = isOverdue(lead);
  const note =
    lead.status === "khong-thanh" && lead.lost_reason
      ? { text: lead.lost_reason, cls: "text-faint" }
      : tag
        ? { text: tag.text, cls: tag.cls === "good" ? "text-good" : tag.cls === "bad" ? "text-bad" : "text-[#b45309]" }
        : lead.remind_on
          ? { text: `Nhắc lại ${lead.remind_on.slice(5).split("-").reverse().join("/")}`, cls: "text-muted" }
          : null;
  const dash = <span className="text-faint">—</span>;
  return (
    <Link
      href={href}
      scroll={false}
      className={`${LEAD_COLS} border-t border-[var(--color-line)] px-5 py-3 text-[14px] transition-colors hover:bg-[var(--color-hover)] ${selected ? "bg-[var(--color-soft)]" : ""}`}
      title={overdue ? "Quá 24 giờ chưa liên hệ" : undefined}
    >
      <b className="min-w-0 truncate font-semibold">
        {lead.full_name}
        {lead.for_whom === "con" ? <span className="font-normal text-muted"> (con)</span> : null}
      </b>
      <span className="num min-w-0 truncate text-muted">{SHOW_PERSONAL ? lead.phone || "—" : "—"}</span>
      <span className="min-w-0 truncate">{courseTitle ?? dash}</span>
      <span className="min-w-0 truncate text-muted">{availabilityText(lead.availability) || dash}</span>
      <span className="min-w-0 truncate text-muted">{assignee ?? <span className="text-faint">Chưa giao</span>}</span>
      <span className={`min-w-0 truncate text-[13px] font-medium ${note?.cls ?? ""}`}>{note ? note.text : dash}</span>
      <span className={`text-right text-[13px] ${overdue ? "font-semibold text-bad" : "text-faint"}`}>{ageText(lead.created_at)}</span>
    </Link>
  );
}
