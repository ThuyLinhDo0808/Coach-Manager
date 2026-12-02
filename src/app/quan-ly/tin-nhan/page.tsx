import { PageHead } from "@/components/admin-shell";
import { Avatar } from "@/components/avatar";
import { Conversation, ThreadList } from "@/components/chat";
import { Icon } from "@/components/icon";
import { staffSend } from "@/app/quan-ly/_actions/chat";
import { requirePerm } from "@/lib/auth";
import { getStaffThread, getStaffThreads } from "@/lib/chat-data";

export const metadata = { title: "Tin nhắn" };

/**
 * Tin nhắn (khu Quản lý và khu Coach) — hai hộp thư tách riêng, không trộn:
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

  return (
    <>
      <PageHead icon="chat" color="pink" title="Tin nhắn" sub={`${session.zone === "coach" ? "Học viên nhắn riêng bạn" : "Học viên nhắn trung tâm"} · ${threads.length} cuộc trò chuyện${unread ? ` · ${unread} tin chưa đọc` : ""}`} />
      <div className={`chatwrap ${active ? "open" : ""}`}>
        <aside className="chatlist">
          <ThreadList
            active={active?.id}
            empty={session.zone === "coach" ? "Chưa có học viên nào nhắn riêng bạn." : "Chưa có học viên nào nhắn trung tâm."}
            items={threads.map((t) => ({
              id: t.id,
              href: `${base}?t=${t.id}`,
              name: t.student.name,
              avatar: null,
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
