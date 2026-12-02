import { PageHead } from "@/components/admin-shell";
import { Avatar } from "@/components/avatar";
import { Conversation } from "@/components/chat";
import { ChatPulse, StaffThreadTabs } from "@/components/chat-client";
import { Icon } from "@/components/icon";
import { markThreadDone, markThreadDoneForm, staffPulse, staffSend } from "@/app/quan-ly/_actions/chat";
import { requirePerm } from "@/lib/auth";
import { getStaffThread, getStaffThreads, threadsSig } from "@/lib/chat-data";

export const metadata = { title: "Hỗ trợ" };

/**
 * Hỗ trợ — tin nhắn học viên (khu Quản lý và khu Coach), hai hộp thư tách riêng, không trộn; mỗi hộp chia tab Mới / Đã xử lý:
 * - khu Quản lý: tin học viên gửi TRUNG TÂM (sale + quản lý đào tạo trả lời);
 * - khu Coach: tin học viên gửi riêng coach đang đăng nhập (chỉ coach đó đọc).
 * Yêu cầu đặt lịch từ khu học viên còn tạo nhu cầu ở Tuyển sinh.
 */
export default async function StaffMessages({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const session = await requirePerm("tin-nhan");
  const sp = await searchParams;
  const threads = await getStaffThreads(session);
  const pick = sp.t && threads.some((t) => t.id === sp.t) ? sp.t : null;
  const active = pick ? await getStaffThread(pick) : null;
  const base = `${session.base}/tin-nhan`;
  const unread = threads.reduce((n, t) => n + Number(t.unread || 0), 0);
  const waiting = threads.filter((t) => !t.done).length;
  const activeDone = threads.find((t) => t.id === active?.id)?.done ?? false;

  return (
    <>
      <PageHead icon="chat" color="pink" title="Hỗ trợ" sub={`${session.zone === "coach" ? "Học viên nhắn riêng bạn" : "Học viên nhắn trung tâm"} · ${waiting} cần xử lý${unread ? ` · ${unread} tin chưa đọc` : ""}`} />
      <ChatPulse initial={threadsSig(threads)} check={staffPulse} />
      <div className={`chatwrap ${active ? "open" : ""}`}>
        <aside className="chatlist">
          <StaffThreadTabs
            active={active?.id}
            setDone={markThreadDone}
            items={threads.map((t) => ({
              id: t.id,
              href: `${base}?t=${t.id}`,
              name: t.student.name,
              last: t.last ? `${t.last.from_student ? "" : "Đã trả lời: "}${t.last.body}` : null,
              at: t.last?.created_at ?? null,
              unread: t.id === active?.id ? 0 : Number(t.unread || 0),
              done: Boolean(t.done),
            }))}
          />
        </aside>
        {active ? (
          <Conversation
            threadId={active.id}
            back={base}
            send={staffSend}
            placeholder="Trả lời học viên…"
            actions={
              <form action={markThreadDoneForm}>
                <input type="hidden" name="thread" value={active.id} />
                <input type="hidden" name="done" value={activeDone ? "0" : "1"} />
                <button className={`btn sm ${activeDone ? "" : "primary"}`}>{activeDone ? "↺ Chuyển lại Mới" : "✓ Đã xong"}</button>
              </form>
            }
            head={
              <>
                <Avatar name={active.student.name} size={42} soft />
                <span className="min-w-0">
                  <b className="block truncate font-semibold">{active.student.name}</b>
                  <span className="sub block truncate">Học viên</span>
                </span>
              </>
            }
            messages={active.messages.map((m) => ({ id: m.id, body: m.body, mine: !m.from_student, created_at: m.created_at, author: m.author }))}
          />
        ) : (
          <section className="chatbox hide-m grid place-items-center text-center">
            <div>
              <span className="ricon mx-auto !size-14">
                <Icon name="chat" size={22} />
              </span>
              <p className="mt-3 font-semibold">Chọn một cuộc trò chuyện</p>
              <p className="sub">Yêu cầu đặt lịch của học viên cũng nằm ở đây và ở Tuyển sinh → Nhu cầu.</p>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
