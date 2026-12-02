"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { Avatar } from "@/components/avatar";
import { dmy, vnDate, vnTime } from "@/lib/time";

type State = { ok?: boolean; message: string } | null;

function SendButton() {
  const { pending } = useFormStatus();
  return (
    <button className="btn primary" disabled={pending}>
      {pending ? "Đang gửi…" : "Gửi"}
    </button>
  );
}

/** Ô soạn tin: Enter gửi, Shift + Enter xuống dòng (không gửi khi đang gõ dấu bằng bộ gõ). */
export function ChatComposer({ threadId, send, placeholder }: { threadId: string; send: (p: State, f: FormData) => Promise<State>; placeholder: string }) {
  const [state, action] = useActionState(send, null);
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} action={action} className="composer">
      <input type="hidden" name="thread" value={threadId} />
      <textarea
        name="body"
        required
        maxLength={2000}
        rows={1}
        placeholder={placeholder}
        aria-label="Nội dung tin nhắn"
        className="input"
        autoFocus
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (e.currentTarget.value.trim()) ref.current?.requestSubmit();
          }
        }}
        onInput={(e) => {
          const t = e.currentTarget;
          t.style.height = "auto";
          t.style.height = `${Math.min(t.scrollHeight, 160)}px`;
        }}
      />
      <SendButton />
      {state?.message && !state.ok && (
        <div className="err" role="alert">
          {state.message}
        </div>
      )}
      <small className="hint">Enter để gửi · Shift + Enter để xuống dòng</small>
    </form>
  );
}

/** Khung tin nhắn: tự cuộn xuống tin mới nhất khi có tin mới. */
export function MessageScroller({ count, children }: { count: number; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count]);
  return (
    <div ref={ref} className="msgs" aria-live="polite">
      {children}
    </div>
  );
}

/**
 * Tin nhắn gần như tức thời: cứ 3 giây hỏi máy chủ "dấu" hộp thư (mốc tin cuối + số chưa đọc); khác lần trước thì tải lại
 * dữ liệu trang (không cần F5). Chỉ chạy khi tab đang mở.
 */
export function ChatPulse({ initial, check, seconds = 3 }: { initial: string; check: () => Promise<string>; seconds?: number }) {
  const router = useRouter();
  const last = useRef(initial);
  useEffect(() => {
    last.current = initial;
  }, [initial]);
  useEffect(() => {
    let busy = false;
    const id = window.setInterval(async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const sig = await check();
        if (sig && sig !== last.current) {
          last.current = sig;
          router.refresh();
        }
      } catch {
        /* mất mạng: thử lại lần sau */
      } finally {
        busy = false;
      }
    }, seconds * 1000);
    return () => window.clearInterval(id);
  }, [check, router, seconds]);
  return null;
}

export type TabThread = { id: string; href: string; name: string; last: string | null; at: string | null; unread: number; done: boolean };

/**
 * Danh sách cuộc trò chuyện của đội ngũ chia 2 tab "Mới" / "Đã xử lý". Kéo một cuộc thả vào tab kia để chuyển, hoặc bấm ✓ /
 * ↺ trên dòng. Học viên nhắn tin mới thì cuộc đã xử lý tự quay lại tab Mới (database tính).
 */
export function StaffThreadTabs({ items, active, setDone }: { items: TabThread[]; active?: string; setDone: (id: string, done: boolean) => Promise<void> }) {
  const router = useRouter();
  const activeItem = items.find((t) => t.id === active);
  const [tab, setTab] = useState<"moi" | "xong">(activeItem?.done ? "xong" : "moi");
  const [over, setOver] = useState<"moi" | "xong" | null>(null);
  const [pending, start] = useTransition();
  const today = vnDate();
  const move = (id: string, done: boolean) =>
    start(async () => {
      await setDone(id, done);
      router.refresh();
    });
  const list = items.filter((t) => (tab === "xong" ? t.done : !t.done));
  const count = (k: "moi" | "xong") => items.filter((t) => (k === "xong" ? t.done : !t.done)).length;
  const tabBtn = (k: "moi" | "xong", label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === k}
      className={`${tab === k ? "on" : ""} ${over === k ? "drop" : ""}`}
      onClick={() => setTab(k)}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(k);
      }}
      onDragLeave={() => setOver(null)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(null);
        const id = e.dataTransfer.getData("text/thread");
        const t = items.find((x) => x.id === id);
        if (t && t.done !== (k === "xong")) move(id, k === "xong");
      }}
    >
      {label} <span className="num">{count(k)}</span>
    </button>
  );
  return (
    <div className={pending ? "opacity-70" : ""}>
      <div className="seg chattabs mb-3" role="tablist" aria-label="Trạng thái hội thoại">
        {tabBtn("moi", "Mới")}
        {tabBtn("xong", "Đã xử lý")}
      </div>
      {list.length === 0 && <div className="sub px-2 py-3">{tab === "xong" ? "Chưa có cuộc nào đã xử lý." : "Không còn tin nhắn cần xử lý."}</div>}
      <div className="grid content-start gap-1">
        {list.map((t) => (
          <div
            key={t.id}
            className={`chatitem draggable ${t.id === active ? "on" : ""}`}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("text/thread", t.id);
              e.dataTransfer.effectAllowed = "move";
            }}
          >
            <Link href={t.href} scroll={false} className="flex min-w-0 flex-1 items-center gap-3" draggable={false} aria-current={t.id === active ? "true" : undefined}>
              <Avatar name={t.name} size={44} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <b className="truncate font-semibold">{t.name}</b>
                  {t.at && <small className="num flex-none text-faint">{vnDate(t.at) === today ? vnTime(t.at) : dmy(vnDate(t.at))}</small>}
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="sub block truncate">{t.last ?? ""}</span>
                  {t.unread > 0 && <span className="bellcount !static">{t.unread}</span>}
                </span>
              </span>
            </Link>
            <button
              type="button"
              className="kebab flex-none"
              onClick={() => move(t.id, !t.done)}
              title={t.done ? "Chuyển lại Mới" : "Đã xong"}
              aria-label={t.done ? `Chuyển ${t.name} lại Mới` : `Đánh dấu ${t.name} đã xử lý`}
            >
              {t.done ? "↺" : "✓"}
            </button>
          </div>
        ))}
      </div>
      <p className="sub mt-3 px-2">Kéo một cuộc trò chuyện thả vào tab để đổi trạng thái.</p>
    </div>
  );
}
