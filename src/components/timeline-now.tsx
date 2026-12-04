"use client";

import { useEffect, useRef, useState } from "react";

const vnMinutes = () => {
  const d = new Date(Date.now() + 7 * 3600_000);
  return d.getUTCHours() * 60 + d.getUTCMinutes();
};

/**
 * Vạch giờ hiện tại trên Lịch dạy dạng lưới (chỉ khi xem hôm nay), tự cập nhật mỗi phút; khi mở trang tự cuộn tới giờ hiện tại
 * (ngày khác: tới buổi sớm nhất). Đặt trong `.tl-grid`; vị trí theo biến CSS --name / --slot của lưới.
 */
export function TimelineNow({ from, to, slot, today, focus }: { from: number; to: number; slot: number; today: boolean; focus: number | null }) {
  const [now, setNow] = useState<number | null>(null);
  const line = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!today) return;
    const tick = () => setNow(vnMinutes());
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [today]);
  useEffect(() => {
    const box = line.current?.closest(".tl-scroll") as HTMLElement | null;
    if (!box) return;
    const target = today ? vnMinutes() - 60 : focus != null ? focus - 30 : null;
    if (target == null) return;
    const css = getComputedStyle(box.querySelector(".tl-grid") ?? box);
    const slotPx = parseFloat(css.getPropertyValue("--slot")) || 56;
    box.scrollLeft = Math.max(0, ((target - from) / slot) * slotPx);
  }, [today, focus, from, slot]);
  const show = today && now != null && now >= from && now <= to;
  const text = now == null ? "" : `${String(Math.floor(now / 60)).padStart(2, "0")}:${String(now % 60).padStart(2, "0")}`;
  return (
    <div
      ref={line}
      className="tl-now"
      data-time={text}
      aria-label={show ? `Bây giờ ${text}` : undefined}
      style={{ left: `calc(var(--name) + ${((now ?? from) - from) / slot} * var(--slot))`, display: show ? undefined : "none" }}
    />
  );
}
