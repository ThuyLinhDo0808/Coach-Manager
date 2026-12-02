/** Vòng tiến độ dạng vạch (mẫu Tutelo "Account Progress"): vạch đậm = phần đã xong. */
export function TickRing({ pct, label, sub, size = 190 }: { pct: number; label?: string; sub?: string; size?: number }) {
  const TICKS = 44;
  // làm tròn toạ độ để máy chủ và trình duyệt ra cùng một chuỗi (tránh lệch khi hydrate)
  const r = (n: number) => Math.round(n * 100) / 100;
  const p = Math.max(0, Math.min(100, pct));
  return (
    <div className="relative mx-auto" style={{ width: size, height: size }} role="img" aria-label={`${label ?? `${p}%`}${sub ? ` · ${sub}` : ""}`}>
      <svg viewBox="0 0 180 180" className="size-full">
        {Array.from({ length: TICKS }, (_, i) => {
          const a = (i / TICKS) * Math.PI * 2 - Math.PI / 2;
          const on = i / TICKS < p / 100;
          return (
            <line
              key={i}
              x1={r(90 + Math.cos(a) * 64)}
              y1={r(90 + Math.sin(a) * 64)}
              x2={r(90 + Math.cos(a) * 84)}
              y2={r(90 + Math.sin(a) * 84)}
              stroke={on ? "var(--color-navy)" : "var(--color-track)"}
              strokeWidth={6}
              strokeLinecap="round"
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <b className="text-[36px] leading-none font-medium tracking-tight">{label ?? `${p}%`}</b>
        {sub && <span className="sub mt-1.5">{sub}</span>}
      </div>
    </div>
  );
}
