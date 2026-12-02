// Giao diện tin nhắn dùng chung khu học viên và khu Coach / Quản lý (mẫu Tutelo "Messages").
import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { AutoRefresh } from "@/components/auto-refresh";
import { dmy, vnDate, vnTime } from "@/lib/time";

type State = { ok?: boolean; message: string } | null;
export type ThreadItem = { id: string; href: string; name: string; avatar: string | null; sub: string; last: string | null; at: string | null; unread: number; tag?: string };
export type Bubble = { id: string; body: string; mine: boolean; created_at: string; author?: string | null };

const when = (iso: string, today: string) => (vnDate(iso) === today ? vnTime(iso) : dmy(vnDate(iso)));

/** Danh sách cuộc trò chuyện bên trái. */
export function ThreadList({ items, active, empty }: { items: ThreadItem[]; active?: string; empty: React.ReactNode }) {
  const today = vnDate();
  return (
    <div className="grid content-start gap-1">
      {items.length === 0 && <div className="sub px-2 py-3">{empty}</div>}
      {items.map((t) => (
        <Link key={t.id} href={t.href} scroll={false} className={`chatitem ${t.id === active ? "on" : ""}`} aria-current={t.id === active ? "true" : undefined}>
          <Avatar name={t.name} url={t.avatar} size={44} />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <b className="truncate font-semibold">{t.name}</b>
              {t.at && <small className="num flex-none text-faint">{when(t.at, today)}</small>}
            </span>
            <span className="flex items-center justify-between gap-2">
              <span className="sub flex min-w-0 items-center gap-1.5">
                {t.tag && <span className="pill n flex-none !px-2 !py-0 !text-[11px]">{t.tag}</span>}
                <span className="truncate">{t.last ?? t.sub}</span>
              </span>
              {t.unread > 0 && <span className="bellcount !static">{t.unread}</span>}
            </span>
          </span>
        </Link>
      ))}
    </div>
  );
}

/** Khung trò chuyện: đầu (người đang nói chuyện), bong bóng tin nhắn, ô soạn. Tự làm mới 10 giây/lần. */
export function Conversation({
  threadId,
  head,
  messages,
  send,
  placeholder = "Nhập tin nhắn…",
  back,
}: {
  threadId: string;
  head: React.ReactNode;
  messages: Bubble[];
  send: (p: State, f: FormData) => Promise<State>;
  placeholder?: string;
  back?: string;
}) {
  const today = vnDate();
  return (
    <section className="chatbox">
      <AutoRefresh seconds={10} />
      <header>
        {back && (
          <Link href={back} className="btn sm only-m" aria-label="Quay lại danh sách">
            ←
          </Link>
        )}
        {head}
      </header>
      <div className="msgs" aria-live="polite">
        {messages.length === 0 && <p className="sub m-auto text-center">Chưa có tin nhắn. Gửi lời chào để bắt đầu nhé.</p>}
        {messages.map((m, i) => {
          const day = vnDate(m.created_at);
          const sep = i === 0 || vnDate(messages[i - 1].created_at) !== day;
          return (
            <div key={m.id} className="contents">
              {sep && <div className="daysep">{day === today ? "Hôm nay" : dmy(day, true)}</div>}
              <div className={`bubble ${m.mine ? "me" : ""}`}>
                {m.author && <small className="block font-semibold opacity-70">{m.author}</small>}
                <span className="whitespace-pre-line">{m.body}</span>
                <small className="num mt-1 block text-right opacity-60">{vnTime(m.created_at)}</small>
              </div>
            </div>
          );
        })}
      </div>
      <ActionForm action={send} className="composer">
        <input type="hidden" name="thread" value={threadId} />
        <textarea name="body" required maxLength={2000} rows={1} placeholder={placeholder} aria-label="Nội dung tin nhắn" className="input" />
        <Submit className="btn primary" pendingText="Đang gửi…">
          Gửi
        </Submit>
      </ActionForm>
    </section>
  );
}
