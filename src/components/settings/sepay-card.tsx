import { CopyButton } from "@/components/copy-button";
import { dong } from "@/lib/money";
import { dmy, vnDate, vnTime } from "@/lib/time";

export type BankTx = { id: string; amount: number; content: string | null; gateway: string | null; match_status: "khop" | "thieu" | "khong-khop"; created_at: string; tx_time: string | null };
const MATCH: Record<BankTx["match_status"], [string, string]> = { khop: ["Khớp offer", "good"], thieu: ["Khớp, còn thiếu", "warn"], "khong-khop": ["Không có mã offer", "n"] };

/** Cài đặt › Thanh toán: hướng dẫn nối SePay và các giao dịch ngân hàng gần đây. */
export function SepayCard({ webhookUrl, txs }: { webhookUrl: string; txs: BankTx[] }) {
  return (
    <section className="card mt-4">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="h2 mb-0">Đối soát ngân hàng (SePay)</h2>
        <span className={`pill ${txs.length ? "good" : "n"}`}>{txs.length ? "Đã nhận giao dịch" : "Chưa có giao dịch"}</span>
      </div>
      <p className="mb-3 text-[13px] text-muted">
        Tiền vào tài khoản nhận học phí có nội dung chứa mã offer (ví dụ CTM 7K2QX9) thì offer tự chuyển sang “đã báo chuyển” và ghi “Ngân hàng đã nhận”. Team Leader / quản lý vẫn bấm Xác nhận tiền.
      </p>
      <ol className="mb-3 grid gap-1.5 pl-5 text-[13px]" style={{ listStyle: "decimal" }}>
        <li>my.sepay.vn → Ngân hàng: liên kết tài khoản nhận học phí (đúng số tài khoản ở trên).</li>
        <li>
          my.sepay.vn → Tích hợp WebHooks → Thêm webhook: sự kiện “Có tiền vào”, URL:
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <code className="rounded-[8px] bg-page px-2 py-1 text-[13px] break-all">{webhookUrl}</code>
            <CopyButton text={webhookUrl} label="Sao chép" />
          </div>
        </li>
        <li>Kiểu chứng thực: <b>API Key</b>, tự đặt một chuỗi dài khó đoán. Lưu chuỗi đó vào Supabase Vault tên <code>sepay_api_key</code> (lệnh ở README › SePay). Không gửi chuỗi này qua chat.</li>
        <li>Chuyển thử 10.000 đ với nội dung là mã một offer đang mở; giao dịch hiện ở bảng dưới trong vài giây.</li>
      </ol>
      {txs.length > 0 && (
        <div>
          <h3 className="h3 mb-1">Giao dịch gần đây</h3>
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
