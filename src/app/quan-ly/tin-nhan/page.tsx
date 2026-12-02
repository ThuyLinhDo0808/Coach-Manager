import { PageHead } from "@/components/admin-shell";
import { Avatar } from "@/components/avatar";
import { Conversation, ThreadList } from "@/components/chat";
import { Icon } from "@/components/icon";
import { staffSend } from "@/app/quan-ly/_actions/chat";
import { requirePerm } from "@/lib/auth";
import { getStaffThread, getStaffThreads } from "@/lib/chat-data";

export const metadata = { title: "Tin nhắn" };

/**
 * Tin nhắn học viên (khu Quản lý và khu Coach): học viên nhắn trung tâm (sale, quản lý đào tạo trả lời) hoặc nhắn riêng
 * một coach; yêu cầu đặt lịch từ khu học viên cũng hiện ở đây kèm nhu cầu trong Tuyển sinh.
 */
export default async function StaffMessages({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const session = await requirePerm("tin-nhan");
  const sp = await searchParams;
  // cuộc trò chuyện học viên mới mở mà chưa gửi tin nào thì không hiện cho đội ngũ
  const threads = (await getStaffThreads(session)).filter((t) => t.last);
  const pick = sp.t && threads.some((t) => t.id === sp.t) ? sp.t : null;
  const active = pick ? await getStaffThread(pick) : null;
  const base = `${session.base}/tin-nhan`;
  const unread = threads.reduce((n, t) => n + Number(t.unread || 0), 0);
  // học viên nhắn tới ai: trung tâm (sale + quản lý đào tạo trả lời), riêng bạn, hay riêng một coach khác
  const to = (staffUserId: string | null, name: string) => (!staffUserId ? "Trung tâm" : staffUserId === session.userId ? "Bạn" : name);

  return (
    <>
      <PageHead icon="chat" color="pink" title="Tin nhắn" sub={`${threads.length} cuộc trò chuyện${unread ? ` · ${unread} tin chưa đọc` : ""}`} />
      <div className={`chatwrap ${active ? "open" : ""}`}>
        <aside className="chatlist">
          <ThreadList
            active={active?.id}
            empty={session.zone === "coach" ? "Chưa có học viên nào nhắn riêng bạn." : "Chưa có tin nhắn nào từ học viên."}
            items={threads.map((t) => ({
              id: t.id,
              href: `${base}?t=${t.id}`,
              name: t.student.name,
              avatar: null,
              tag: `→ ${to(t.staff_user_id, t.to.name)}`,
              sub: "Học viên",
              last: t.last ? `${t.last.from_student ? "" : "Đã trả lời: "}${t.last.body}` : null,
              at: t.last?.created_at ?? null,
              unread: t.id === active?.id ? 0 : Number(t.unread || 0),
            }))}
          />
        </aside>
        {active ? (
          <Conversation
            threadId={active.id}
            back={base}
            send={staffSend}
            placeholder="Trả lời học viên…"
            head={
              <>
                <Avatar name={active.student.name} size={42} soft />
                <span className="min-w-0">
                  <b className="block truncate font-semibold">{active.student.name}</b>
                  <span className="sub block truncate">Học viên · nhắn tới {to(active.staff_user_id, active.staff.name).toLowerCase() === "bạn" ? "riêng bạn" : to(active.staff_user_id, active.staff.name)}</span>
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
