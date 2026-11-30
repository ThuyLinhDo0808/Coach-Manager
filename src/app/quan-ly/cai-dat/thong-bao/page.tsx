import { NotifyForm } from "@/components/settings/notify-form";
import { requireOwner } from "@/lib/owner";
import { getSettings } from "@/lib/settings";
import { serverClient } from "@/lib/supabase/server";
import { dmy, vnDate, vnTime } from "@/lib/time";

export const metadata = { title: "Thông báo" };

type LogRow = { id: string; kind: string; to_email: string; subject: string; status: "da-gui" | "chua-cau-hinh" | "loi"; error: string | null; created_at: string };
const STATUS: Record<LogRow["status"], [string, string]> = { "da-gui": ["Đã gửi", "good"], "chua-cau-hinh": ["Chưa có khoá Resend", "warn"], loi: ["Lỗi", "bad"] };

export default async function ThongBaoPage() {
  const session = await requireOwner();
  const db = await serverClient();
  const { data } = await db.from("notify_log").select("id, kind, to_email, subject, status, error, created_at").eq("coach_id", session.coach.id).order("created_at", { ascending: false }).limit(20);
  const log = (data ?? []) as LogRow[];
  const notConfigured = log.some((l) => l.status === "chua-cau-hinh");
  return (
    <>
      <NotifyForm notify={getSettings(session.coach.settings).notify} />
      <section className="card mt-4">
        <h2 className="h2">Email gần đây</h2>
        <p className="mb-2 text-[13px] text-muted">
          Email gửi tự động qua Resend từ database: nhu cầu mới → sale, học viên báo đã chuyển khoản → Team Leader và quản lý, học viên báo nghỉ → người dạy, nhắc lịch học → học viên. Chỉ gửi những mục bật kênh Email ở trên.
        </p>
        {notConfigured && (
          <p className="mb-2 rounded-[12px] bg-warnbg px-3 py-2 text-[13px] text-warn">
            Chưa có khoá Resend nên chưa gửi được email. Đặt khoá trong Supabase Vault theo hướng dẫn ở README (mục Email thông báo).
          </p>
        )}
        {log.length === 0 && <div className="text-[13px] text-faint">Chưa có email nào.</div>}
        {log.map((l) => (
          <div key={l.id} className="divide-row flex flex-wrap items-center gap-2 py-2 first:border-t-0">
            <span className="num w-[92px] shrink-0 text-[13px] text-faint">{dmy(vnDate(l.created_at))} {vnTime(l.created_at)}</span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{l.subject}</div>
              <div className="truncate text-[13px] text-faint">{l.to_email}{l.error ? ` · ${l.error}` : ""}</div>
            </div>
            <span className={`pill ${STATUS[l.status][1]}`}>{STATUS[l.status][0]}</span>
          </div>
        ))}
      </section>
    </>
  );
}
