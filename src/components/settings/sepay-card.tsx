import { dong } from "@/lib/money";
import { dmy, vnDate, vnTime } from "@/lib/time";

export type BankTx = { id: string; amount: number; content: string | null; gateway: string | null; match_status: "khop" | "thieu" | "khong-khop"; created_at: string; tx_time: string | null };
const MATCH: Record<BankTx["match_status"], [string, string]> = { khop: ["Khớp offer", "good"], thieu: ["Khớp, còn thiếu", "warn"], "khong-khop": ["Không có mã offer", "n"] };

/** Tài chính › Thu chi › Giao dịch ngân hàng: giao dịch ngân hàng gần đây (SePay) và việc tự khớp với offer. Nối SePay do Admin NexusZone làm. */
export function SepayCard({ txs }: { txs: BankTx[] }) {
  return (
    <section className="card">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="h2 mb-0">Giao dịch ngân hàng</h2>
        <span className={`pill ${txs.length ? "good" : "n"}`}>{txs.length ? "Đang nhận giao dịch" : "Chưa có giao dịch"}</span>
      </div>
      <p className="mb-3 text-[13px] text-muted">
        Tiền vào có nội dung chứa mã offer (ví dụ CTM 7K2QX9) thì offer tự chuyển sang “đã báo chuyển”; quản lý vẫn xác nhận tiền ở chi tiết nhu cầu.
      </p>
      {txs.length === 0 && <div className="py-6 text-center text-[13px] text-faint">Chưa có giao dịch nào.</div>}
      {txs.length > 0 && (
        <div>
          {txs.map((t) => (
            <div key={t.id} className="divide-row flex flex-wrap items-center gap-2 py-2 first:border-t-0">
              <span className="num w-[92px] shrink-0 text-[13px] text-faint">{dmy(vnDate(t.tx_time ?? t.created_at))} {vnTime(t.tx_time ?? t.created_at)}</span>
              <div className="min-w-0 flex-1">
                <b className="num">{dong(t.amount)}</b>
                <div className="truncate text-[13px] text-faint">{[t.gateway, t.content].filter(Boolean).join(" · ") || "—"}</div>
              </div>
              <span className={`pill ${MATCH[t.match_status][1]}`}>{MATCH[t.match_status][0]}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
