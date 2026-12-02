import { Avatar } from "@/components/avatar";
import { Conversation, ThreadList } from "@/components/chat";
import { ChatPulse } from "@/components/chat-client";
import { Icon } from "@/components/icon";
import { getTeam } from "@/lib/data";
import { getThread, getThreads } from "@/lib/student";
import { sendChat, startChat, studentPulse } from "../../actions";
import { portalContext } from "../../_ui/context";

export const metadata = { title: "Tin nhắn" };

/** Tin nhắn (mẫu Tutelo "Messages"): trò chuyện với trung tâm (sale) và từng coach; yêu cầu đặt lịch cũng hiện ở đây. */
export default async function StudentMessages({ searchParams }: { searchParams: Promise<{ t?: string; loi?: string }> }) {
  const sp = await searchParams;
  const { center, brand } = await portalContext();
  if (!center) return null;
  const [threads, team] = await Promise.all([getThreads(), getTeam()]);
  const mine = threads.filter((t) => t.coach_id === center.coach_id);
  const active = sp.t ? await getThread(sp.t) : null;
  const started = new Set(mine.map((t) => t.staff_user_id ?? ""));
  const canStart = [{ user: "", name: brand, sub: "Tư vấn, học phí, xếp lịch" }, ...team.filter((t) => t.user_id).map((t) => ({ user: t.user_id!, name: t.display_name, sub: t.title ?? "Coach" }))].filter(
    (x) => !started.has(x.user),
  );

  return (
    <div className={`chatwrap ${active ? "open" : ""}`}>
      <ChatPulse initial={threads.map((t) => `${t.id}:${t.last_at}:${t.unread}`).join("|")} check={studentPulse} />
      <aside className="chatlist">
        {sp.loi && (
          <p className="err mb-3" role="alert">
            Chưa mở được cuộc trò chuyện, bạn thử lại sau nhé.
          </p>
        )}
        <ThreadList
          active={active?.id}
          empty="Chưa có cuộc trò chuyện nào."
          items={mine.map((t) => ({
            id: t.id,
            href: `/hoc-vien/tin-nhan?t=${t.id}`,
            name: t.staff_user_id ? t.staff.name : brand,
            avatar: t.staff.avatar,
            sub: t.staff.title,
            last: t.last ? `${t.last.from_student ? "Bạn: " : ""}${t.last.body}` : null,
            at: t.last?.created_at ?? null,
            unread: t.id === active?.id ? 0 : t.unread,
          }))}
        />
        {canStart.length > 0 && (
          <div className="mt-5">
            <div className="sub mb-2 px-2">Bắt đầu trò chuyện</div>
            {canStart.map((x) => (
              <form key={x.user || "center"} action={startChat}>
                <input type="hidden" name="coach_id" value={center.coach_id} />
                <input type="hidden" name="staff" value={x.user} />
                <button className="chatitem w-full text-left">
                  <span className="ricon !size-11">
                    <Icon name={x.user ? "users" : "chat"} size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate font-semibold">{x.name}</b>
                    <span className="sub block truncate">{x.sub}</span>
                  </span>
                  <Icon name="plus" size={16} />
                </button>
              </form>
            ))}
          </div>
        )}
      </aside>
      {active ? (
        <Conversation
          threadId={active.id}
          back="/hoc-vien/tin-nhan"
          send={sendChat}
          head={
            <>
              <Avatar name={active.staff_user_id ? active.staff.name : brand} url={active.staff.avatar} size={42} />
              <span className="min-w-0">
                <b className="block truncate font-semibold">{active.staff_user_id ? active.staff.name : brand}</b>
                <span className="sub block truncate">{active.staff_user_id ? `${active.staff.title} · chỉ coach này đọc được` : "Trung tâm — sale và quản lý đào tạo trả lời"}</span>
              </span>
            </>
          }
          messages={active.messages.map((m) => ({ id: m.id, body: m.body, mine: m.from_student, created_at: m.created_at, author: active.staff_user_id ? null : m.author }))}
        />
      ) : (
        <section className="chatbox hide-m grid place-items-center text-center">
          <div>
            <span className="ricon mx-auto !size-14">
              <Icon name="chat" size={22} />
            </span>
            <p className="mt-3 font-semibold">Chọn một cuộc trò chuyện</p>
            <p className="sub">Hỏi lịch, học phí hay nhờ coach xem lại kỹ thuật — trung tâm trả lời trong giờ làm việc.</p>
          </div>
        </section>
      )}
    </div>
  );
}
