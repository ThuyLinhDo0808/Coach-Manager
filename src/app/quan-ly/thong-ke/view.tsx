import Link from "next/link";
import { dong, trieu } from "@/lib/money";

export type RevenueView = {
  base: string;
  months: string[];
  /** Học phí các buổi đã dạy theo tháng. */
  taught: number[];
  /** Tiền thu trong sổ theo tháng. */
  cashIn: number[];
  hours: number;
  sessions: number;
  students: number;
  byProgram: { key: string; value: number }[];
  byFormat: { key: string; value: number }[];
  byCoach: { key: string; name: string; value: number }[];
  fresh: number;
  repeat: number;
};

const mLabel = (mo: string) => `T${Number(mo.slice(5))}`;
const share = (v: number, total: number) => (total > 0 ? Math.round((v / total) * 100) : 0);

/** Thanh ngang: nhãn · số tiền · phần trăm của tổng. */
function Bars({ rows, total, empty }: { rows: { key: string; label: string; value: number }[]; total: number; empty: string }) {
  if (!rows.length || total <= 0) return <p className="py-4 text-[13.5px] text-faint">{empty}</p>;
  return (
    <ul className="grid gap-3">
      {rows.map((r) => (
        <li key={r.key} className="min-w-0">
          <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
            <span className="min-w-0 truncate font-medium">{r.label}</span>
            <span className="num flex-none">
              <b className="font-semibold">{trieu(r.value)}</b> <span className="text-faint">· {share(r.value, total)}%</span>
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-[var(--color-track)]">
            <div className="h-full rounded-full bg-[var(--color-navy)]" style={{ width: `${Math.max(share(r.value, total), 2)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/**
 * Thống kê › Doanh thu (04/12/2026, chủ sản phẩm: không lặp Tài chính › Báo cáo): trung tâm bán được bao nhiêu, đến từ đâu,
 * tăng hay giảm — theo tháng, theo khoá học, hình thức, coach đứng lớp, học viên mới / học tiếp, đã thu so với đã dạy.
 * Phần chia cho coach / sale / quỹ / cổ đông và lãi / lỗ chỉ ở Tài chính › Báo cáo.
 */
export function RevenueStats(d: RevenueView) {
  const revenue = d.taught.reduce((s, x) => s + x, 0);
  const cash = d.cashIn.reduce((s, x) => s + x, 0);
  const cur = d.taught.at(-1) ?? 0;
  const prev = d.taught.at(-2) ?? 0;
  const max = Math.max(...d.taught, ...d.cashIn, 1);
  const gap = cash - revenue;
  const coachTop = d.byCoach.slice(0, 6);
  const coachRest = d.byCoach.slice(6).reduce((s, x) => s + x.value, 0);
  const mix = d.fresh + d.repeat;

  return (
    <>
      <div className="kpis">
        <div className="card kpi"><div className="l">Doanh thu đã dạy</div><div className="v">{trieu(revenue)}</div><div className="s">học phí các buổi đã dạy</div></div>
        <div className="card kpi"><div className="l">Tháng này</div><div className="v">{trieu(cur)}</div><div className="s">{prev > 0 ? `tạm tính · tháng trước ${trieu(prev)}` : "tạm tính · chưa có tháng trước để so"}</div></div>
        <div className="card kpi"><div className="l">Học viên đóng học phí</div><div className="v">{d.students}</div><div className="s">{mix > 0 ? `${share(d.repeat, mix)}% doanh thu từ học viên học tiếp` : "chưa có buổi đã dạy"}</div></div>
        <div className="card kpi"><div className="l">Giờ dạy</div><div className="v">{d.hours} giờ</div><div className="s">{d.sessions} buổi đã dạy</div></div>
      </div>

      <div className="grid items-start gap-4 *:min-w-0 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="card">
          <h2 className="h2">
            Doanh thu theo tháng
            <span className="flex gap-2.5 text-xs font-medium">
              <span className="flex items-center gap-[5px]"><i className="size-2.5 rounded-[3px] bg-lime" />Đã dạy</span>
              <span className="flex items-center gap-[5px]"><i className="size-2.5 rounded-[3px] bg-navy" />Đã thu</span>
            </span>
          </h2>
          <div className="flex h-[200px] items-end gap-2.5 border-b border-line px-1" role="img" aria-label={`Theo tháng: ${d.months.map((m, i) => `${mLabel(m)} đã dạy ${trieu(d.taught[i])}, đã thu ${trieu(d.cashIn[i])}`).join("; ")}`}>
            {d.months.map((m, i) => (
              <div key={m} className="flex h-full min-w-0 flex-1 items-end justify-center gap-[3px]" title={`${mLabel(m)}: đã dạy ${dong(d.taught[i])}, đã thu ${dong(d.cashIn[i])}`}>
                <div className="w-[34%] rounded-t-[4px] bg-lime" style={{ height: `${(d.taught[i] / max) * 100}%` }} />
                <div className="w-[34%] rounded-t-[4px] bg-navy" style={{ height: `${(d.cashIn[i] / max) * 100}%` }} />
              </div>
            ))}
          </div>
          <div className="flex gap-2.5 px-1 pt-1.5">{d.months.map((m) => <div key={m} className="flex-1 text-center text-xs text-faint">{mLabel(m)}</div>)}</div>
        </div>

        <div className="card">
          <h2 className="h2">Đã thu so với đã dạy</h2>
          <dl className="grid gap-2.5 text-[14px]">
            <div className="flex justify-between gap-3"><dt className="text-muted">Tiền đã thu (sổ)</dt><dd className="num font-semibold">{dong(cash)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted">Học phí đã dạy</dt><dd className="num font-semibold">{dong(revenue)}</dd></div>
            <div className="divide-row flex justify-between gap-3 pt-2.5">
              <dt className="font-semibold">{gap >= 0 ? "Thu trước, còn nợ buổi" : "Đã dạy nhưng chưa thu"}</dt>
              <dd className={`num font-semibold ${gap >= 0 ? "" : "text-bad"}`}>{dong(Math.abs(gap))}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-faint">{gap >= 0 ? "Học viên đã đóng cho các buổi chưa học — vẫn phải dạy." : "Có buổi đã dạy mà học viên chưa đóng — xem công nợ ở Tài chính › Thu chi."}</p>
        </div>
      </div>

      <div className="mt-4 grid items-start gap-4 *:min-w-0 md:grid-cols-3">
        <div className="card">
          <h2 className="h2">Theo khoá học</h2>
          <Bars rows={d.byProgram.map((r) => ({ ...r, label: r.key }))} total={revenue} empty="Chưa có buổi đã dạy." />
        </div>
        <div className="card">
          <h2 className="h2">Theo hình thức</h2>
          <Bars rows={d.byFormat.map((r) => ({ ...r, label: r.key === "Khác" ? "Khác" : `Lớp ${r.key}` }))} total={revenue} empty="Chưa có buổi đã dạy." />
        </div>
        <div className="card">
          <h2 className="h2">
            Theo coach đứng lớp
            <Link href={`${d.base}/thong-ke/hieu-suat-coach`} className="text-[13px] font-semibold text-muted hover:text-ink">Hiệu suất coach →</Link>
          </h2>
          <Bars
            rows={[...coachTop.map((r) => ({ key: r.key, label: r.name, value: r.value })), ...(coachRest > 0 ? [{ key: "_khac", label: `${d.byCoach.length - 6} coach khác`, value: coachRest }] : [])]}
            total={revenue}
            empty="Chưa có buổi đã dạy."
          />
        </div>
      </div>

      <div className="card mt-4">
        <h2 className="h2">Học viên mới · học tiếp</h2>
        {mix > 0 ? (
          <>
            <div className="flex h-3 overflow-hidden rounded-full bg-[var(--color-track)]" role="img" aria-label={`Học viên mới ${share(d.fresh, mix)}%, học tiếp ${share(d.repeat, mix)}%`}>
              <div className="h-full bg-lime" style={{ width: `${share(d.fresh, mix)}%` }} />
              <div className="h-full bg-navy" style={{ width: `${share(d.repeat, mix)}%` }} />
            </div>
            <div className="mt-2.5 flex flex-wrap justify-between gap-3 text-[13.5px]">
              <span className="flex items-center gap-2"><i className="size-2.5 rounded-[3px] bg-lime" />Học viên mới · <b className="num font-semibold">{trieu(d.fresh)}</b> <span className="text-faint">({share(d.fresh, mix)}%)</span></span>
              <span className="flex items-center gap-2"><i className="size-2.5 rounded-[3px] bg-navy" />Học tiếp (đã từng học) · <b className="num font-semibold">{trieu(d.repeat)}</b> <span className="text-faint">({share(d.repeat, mix)}%)</span></span>
            </div>
          </>
        ) : (
          <p className="text-[13.5px] text-faint">Chưa có buổi đã dạy.</p>
        )}
        <p className="mt-3 text-xs text-faint">
          Doanh thu tính theo buổi đã dạy (học phí mỗi buổi). Chia cho coach / sale / quỹ / cổ đông và lãi / lỗ xem ở{" "}
          <Link href={`${d.base}/tai-chinh/bao-cao`} className="font-semibold underline">Tài chính › Báo cáo</Link>.
        </p>
      </div>
    </>
  );
}
