import { MaybeLink } from "@/components/maybe-link";
import type { SessionRow } from "@/lib/teaching";
import { dayLabel, vnDate, vnTime } from "@/lib/time";

/** Trạng thái hiển thị của một buổi (đang diễn ra / nhận đăng ký / sắp diễn ra / đã xong / đã huỷ). */
export function sessionState(s: SessionRow, now: number, recruiting: boolean, today: string) {
  const start = new Date(s.starts_at).getTime();
  const end = new Date(s.ends_at).getTime();
  if (s.status === "huy") return { key: "huy", label: "Đã huỷ", cls: "is-off" } as const;
  if (s.status === "da-day" || end < now) return { key: "xong", label: s.status === "da-day" ? "Đã dạy" : "Đã qua · chưa điểm danh", cls: "is-done" } as const;
  if (start <= now) return { key: "dang", label: "Đang diễn ra", cls: "is-live" } as const;
  if (recruiting) return { key: "sap", label: "Đang nhận đăng ký", cls: "is-open" } as const;
  return { key: "sap", label: vnDate(s.starts_at) === today ? "Sắp diễn ra hôm nay" : "Sắp diễn ra", cls: "is-soon" } as const;
}

/**
 * Thẻ một buổi dạy kiểu NexusZone Play (trang Tổng quan, Lịch dạy): khối ngày màu theo trạng thái, tên lớp / buổi,
 * hình thức học, trạng thái, giờ · sân, HLV phụ trách, vạch sĩ số.
 */
export function SessionCard({
  s,
  href,
  title,
  format,
  coach,
  venue,
  enrolled,
  max,
  state,
}: {
  s: SessionRow;
  /** null: người xem không mở được trang buổi — thẻ chỉ để xem. */
  href: string | null;
  title: string;
  format: string;
  coach: string | null;
  venue: string | null | undefined;
  enrolled: number;
  max: number | null;
  state: { label: string; cls: string };
}) {
  const d = vnDate(s.starts_at);
  return (
    <MaybeLink href={href} className={`evt ${state.cls}`}>
      <span className="day">
        <small>{dayLabel(d).split(",")[0]}</small>
        <b className="num">{Number(d.slice(8, 10))}</b>
        <small>
          {d.slice(5, 7)}/{d.slice(0, 4)}
        </small>
      </span>
      <span className="body">
        <span className="flex items-start justify-between gap-2">
          <b className="min-w-0 truncate text-[15px] font-semibold">{title}</b>
          <span className="pill n flex-none">{format}</span>
        </span>
        <span className={`state ${state.cls}`}>{state.label}</span>
        <span className="block truncate text-[13.5px]">
          {vnTime(s.starts_at)}–{vnTime(s.ends_at)}
          {venue ? ` · ${venue}` : ""}
        </span>
        <span className="sub block truncate">HLV phụ trách: {coach ?? "chưa phân"}</span>
        {s.kind !== "hoc-thu" && (
          <span className="meter" aria-label={`${enrolled}${max ? `/${max}` : ""} học viên`}>
            <span className="bar">
              <i style={{ width: `${max ? Math.min(100, (enrolled / max) * 100) : enrolled ? 100 : 0}%` }} />
            </span>
            <small className="num">
              {enrolled}
              {max ? `/${max}` : ""} học viên
            </small>
          </span>
        )}
      </span>
    </MaybeLink>
  );
}
