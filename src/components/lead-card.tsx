import Link from "next/link";
import { dmy, vnDate, vnTime } from "@/lib/time";
import { availabilityText } from "@/lib/labels";
import { ageText, isOverdue } from "@/lib/leads";
import type { Lead } from "@/lib/types";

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

export function LeadCard({ lead, courseTitle, assignee, href, selected, trial }: { lead: Lead; courseTitle?: string; assignee?: string | null; href: string; selected?: boolean; trial?: Trial }) {
  const tag = trialTag(trial);
  const overdue = isOverdue(lead);
  const age = lead.birth_year ? `${new Date().getFullYear() - lead.birth_year} tuổi` : null;
  const avail = availabilityText(lead.availability);
  const foot =
    lead.status === "khong-thanh" && lead.lost_reason
      ? lead.lost_reason
      : lead.remind_on
        ? `Nhắc ${lead.remind_on.slice(5).split("-").reverse().join("/")}`
        : ageText(lead.created_at);
  return (
    <Link
      href={href}
      scroll={false}
      className="mb-2 block rounded-[14px] bg-[var(--color-soft)] p-3 transition-colors last:mb-0 hover:bg-[var(--color-hover)]"
      style={{ boxShadow: selected ? "inset 0 0 0 2px var(--color-navy)" : undefined }}
    >
      <div className="flex items-center justify-between gap-2">
        <b className="truncate">{lead.full_name}{lead.for_whom === "con" ? " (con)" : ""}</b>
        {overdue && <span className="pill bad flex-none">24h+</span>}
      </div>
      <div className="text-[13px] text-faint">{[age, lead.area].filter(Boolean).join(" · ") || "—"}</div>
      {tag && <div className={`pill ${tag.cls} mt-2 max-w-full truncate`}>{tag.text}</div>}
      {(courseTitle || avail) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {courseTitle && <span className="pill n max-w-full truncate">{courseTitle}</span>}
          {avail && <span className="pill n max-w-full truncate">{avail}</span>}
        </div>
      )}
      <div className="mt-2.5 flex items-center justify-between text-xs">
        <span className={lead.status === "da-chot" ? "font-bold text-good" : "text-faint"}>{foot}</span>
        {assignee && (
          <span className="avatar" style={{ width: 22, height: 22, fontSize: 10, background: "#fce7f3", color: "#9d174d" }} title={`Phụ trách: ${assignee}`}>
            {assignee.trim().split(/\s+/).pop()![0]?.toUpperCase()}
          </span>
        )}
      </div>
    </Link>
  );
}
