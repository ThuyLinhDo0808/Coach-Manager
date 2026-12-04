import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { Icon } from "@/components/icon";
import { dong, shiftMonth } from "@/lib/money";
import type { AssistantDue, Payout } from "@/lib/split-data";
import type { SessionRow } from "@/lib/teaching";
import { dmy, vnDate, vnTime } from "@/lib/time";

const PART: Record<string, string> = { coach: "dạy", sale: "chốt", "co-dong": "cổ đông", "tro-giang": "trợ giảng", "dieu-chinh": "điều chỉnh", "sua-tay": "sửa tay" };

export type IncomeRow = { sid: string | null; s: SessionRow | undefined; teach: number; teachStudents: number; close: number; closeStudents: number; date: string };

/** Thu nhập của tôi (coach, sale): tạm tính tháng, chi tiết theo buổi, các tháng đã chốt và trạng thái chi trả. */
export function IncomeView({ month, isClosed, teach, close, assist, bySession, myDue, payouts, className }: {
  month: string;
  isClosed: boolean;
  teach: number;
  close: number;
  assist: number;
  bySession: IncomeRow[];
  myDue: AssistantDue[];
  payouts: Payout[];
  className: (id: string | null) => string;
}) {
  const [y, mm] = month.split("-");
  return (
    <>
      <PageHead icon="wallet" color="emerald" title="Thu nhập của tôi" sub={`Tháng ${mm}/${y} · ${isClosed ? "đã chốt" : "tạm tính, chưa chốt"}`}>
        <Link href={`?thang=${shiftMonth(month, -1)}`} className="btn sm glass !flex-none" aria-label="Tháng trước">‹</Link>
        <Link href={`?thang=${shiftMonth(month, 1)}`} className="btn sm glass !flex-none" aria-label="Tháng sau">›</Link>
      </PageHead>
      <div className="kpis">
        <div className="card kpi"><div className="l">{isClosed ? "Cả tháng" : "Tạm tính"}</div><div className="v money">{dong(teach + close + assist)}</div><div className="s">{isClosed ? "dạy + chốt + trợ giảng (phần cổ đông xem ở Phần của tôi)" : "đổi theo điểm danh tới khi chốt"}</div></div>
        {teach > 0 && <div className="card kpi"><div className="l">Phần dạy</div><div className="v money">{dong(teach)}</div><div className="s">{bySession.filter((x) => x.teach).length} buổi đứng lớp</div></div>}
        {close > 0 && <div className="card kpi"><div className="l">Phần chốt</div><div className="v money">{dong(close)}</div><div className="s">học viên do bạn chốt đã học</div></div>}
        {assist > 0 && <div className="card kpi"><div className="l">Trợ giảng</div><div className="v money">{dong(assist)}</div><div className="s">{myDue.reduce((n, d) => n + d.sessions, 0)} buổi</div></div>}
      </div>

      <div className="grid items-start gap-5 *:min-w-0 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section aria-label={`Chi tiết tháng ${mm}/${y}`}>
          <h2 className="h2">Chi tiết tháng {mm}/{y}</h2>
          {bySession.length === 0 && myDue.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-[var(--color-line)] px-5 py-10 text-center text-[14px] text-muted">
              Tháng này chưa có khoản nào. Tiền được tính khi buổi học được điểm danh hoặc hoàn tất.
            </div>
          ) : (
            <ul className="overflow-hidden rounded-[20px] border border-[var(--color-line)] bg-card">
              {bySession.map((x, i) => (
                <li key={x.sid} className={`flex items-center gap-4 px-4 py-3.5 ${i ? "border-t border-[var(--color-line)]" : ""}`}>
                  <div className="w-[52px] flex-none text-center leading-tight">
                    <b className="num block text-[15px] font-semibold">{x.s ? dmy(vnDate(x.s.starts_at)) : dmy(x.date)}</b>
                    {x.s && <span className="num text-[12.5px] text-faint">{vnTime(x.s.starts_at)}</span>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate font-semibold">
                      {className(x.s?.class_id ?? null)}
                      {x.s?.seq ? <span className="font-normal text-muted"> · buổi {x.s.seq}</span> : null}
                    </b>
                    <div className="truncate text-[13px] text-faint">
                      {[x.teach ? `Dạy ${x.teachStudents} học viên · ${dong(x.teach)}` : null, x.close ? `Chốt ${x.closeStudents} học viên · ${dong(x.close)}` : null].filter(Boolean).join("   ·   ")}
                    </div>
                  </div>
                  <span className="num flex-none font-semibold">{dong(x.teach + x.close)}</span>
                </li>
              ))}
              {myDue.map((d, i) => (
                <li key={d.class_id} className={`flex items-center gap-4 px-4 py-3.5 ${bySession.length || i ? "border-t border-[var(--color-line)]" : ""}`}>
                  <div className="grid w-[52px] flex-none place-items-center text-muted" title="Trợ giảng"><Icon name="users" size={18} /></div>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate font-semibold">Trợ giảng · {d.class_title}</b>
                    <div className="text-[13px] text-faint">{d.sessions} buổi{d.per_session ? ` × ${dong(d.per_session)}` : ""}{d.per_month ? ` + ${dong(d.per_month)} / tháng` : ""}{!d.per_session && !d.per_month ? " · chưa có mức trả, Quản lý đào tạo sẽ đặt" : ""}</div>
                  </div>
                  <span className="num flex-none font-semibold">{dong(d.amount)}</span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-[12.5px] text-faint">Phần dạy 50% và phần chốt 10% học phí mỗi buổi (kể cả dạy thay).</p>
        </section>

        <section className="gpanel" aria-label="Đã chốt và chi trả">
          <h2 className="h2 !mb-0">Đã chốt & chi trả</h2>
          {payouts.length === 0 ? (
            <p className="text-[14px] text-muted">Chưa có tháng nào chốt. Cuối tháng trung tâm chốt số, NexusZone chuyển khoản và đánh dấu đã trả ở đây.</p>
          ) : (
            <ul className="grid gap-2">
              {payouts.map((p) => (
                <li key={p.id} className="rounded-[16px] bg-card px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <b className="font-semibold">Tháng {p.month.slice(5)}/{p.month.slice(0, 4)}</b>
                    <span className="num font-semibold">{dong(p.amount)}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-[13px] text-faint">
                    <span className="min-w-0 truncate">{Object.entries(p.breakdown).filter(([, v]) => Number(v)).map(([k, v]) => `${PART[k] ?? k} ${dong(Number(v))}`).join(" · ")}</span>
                    {p.paid_at ? <span className="pill good flex-none">Đã trả {dmy(vnDate(p.paid_at))}</span> : <span className="pill warn flex-none">Chưa trả</span>}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
