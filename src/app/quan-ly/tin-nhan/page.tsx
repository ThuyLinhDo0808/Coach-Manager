import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { Avatar } from "@/components/avatar";
import { Conversation, ThreadList } from "@/components/chat";
import { ChatPulse, StaffThreadTabs } from "@/components/chat-client";
import { Icon } from "@/components/icon";
import { markThreadDone, markThreadDoneForm, staffPulse, staffSend, teamSend, teamStart } from "@/app/quan-ly/_actions/chat";
import { requirePerm } from "@/lib/auth";
import { getStaffThread, getStaffThreads, getTeamPeople, getTeamThread, getTeamThreads, inboxSig } from "@/lib/chat-data";
import { type Role, roleLabel } from "@/lib/permissions";

export const metadata = { title: "Tin nhắn" };

/**
 * Tin nhắn (khu Quản lý và khu Coach), hai hộp thư chọn bằng nút trên đầu:
 * - Học viên — khu Quản lý: tin học viên gửi TRUNG TÂM (sale + quản lý đào tạo trả lời); khu Coach: tin học viên gửi riêng
 *   coach / trợ giảng đang đăng nhập (chỉ người đó đọc). Mỗi hộp chia tab Mới / Đã xử lý. Yêu cầu đặt lịch còn tạo nhu cầu ở Tuyển sinh.
 * - Nội bộ (05/12/2026) — đội ngũ nhắn riêng cho nhau (quản lý đào tạo, sale, coach, trợ giảng), chỉ hai người trong cuộc đọc được.
 */
export default async function StaffMessages({ searchParams }: { searchParams: Promise<{ t?: string; hop?: string; loi?: string }> }) {
  const session = await requirePerm("tin-nhan");
  const sp = await searchParams;
  const inner = sp.hop === "noi-bo";
  const [threads, team] = await Promise.all([getStaffThreads(session), getTeamThreads(session)]);
  const base = `${session.base}/tin-nhan`;
  const unread = threads.reduce((n, t) => n + Number(t.unread || 0), 0);
  const teamUnread = team.reduce((n, t) => n + Number(t.unread || 0), 0);
  const waiting = threads.filter((t) => !t.done).length;

  const tabs = (
    <nav className="seg mb-4" aria-label="Hộp thư">
      <Link href={base} className={inner ? "" : "on"} aria-current={inner ? undefined : "page"}>
        Học viên{unread ? ` · ${unread}` : ""}
      </Link>
      <Link href={`${base}?hop=noi-bo`} className={inner ? "on" : ""} aria-current={inner ? "page" : undefined}>
        Nội bộ{teamUnread ? ` · ${teamUnread}` : ""}
      </Link>
    </nav>
  );
  const pulse = <ChatPulse initial={inboxSig(threads, team)} check={staffPulse} />;

  if (inner) {
    // Cuộc trò chuyện vừa mở chưa có tin thì chưa nằm trong danh sách — vẫn mở được (database kiểm tra người trong cuộc).
    const [people, active] = await Promise.all([getTeamPeople(session), sp.t ? getTeamThread(sp.t) : null]);
    const innerBase = `${base}?hop=noi-bo`;
    const roleText = (roles: string[]) => roles.map((r) => roleLabel(r as Role)).join(", ");
    return (
      <>
        <PageHead icon="chat" color="pink" title="Tin nhắn" sub={`Nội bộ · nhắn riêng đồng nghiệp${teamUnread ? ` · ${teamUnread} tin chưa đọc` : ""}`} />
        {pulse}
        {tabs}
        <div className={`chatwrap ${active ? "open" : ""}`}>
          <aside className="chatlist">
            <form action={teamStart} className="mb-3 flex gap-2">
              <label htmlFor="team-user" className="sr-only">
                Nhắn cho
              </label>
              <select id="team-user" name="user" className="input min-w-0 flex-1" required defaultValue="">
                <option value="" disabled>
                  Nhắn cho đồng nghiệp…
                </option>
                {people.map((p) => (
                  <option key={p.user_id} value={p.user_id}>
                    {p.name}
                    {p.roles.length ? ` · ${roleText(p.roles)}` : ""}
                  </option>
                ))}
              </select>
              <button className="btn primary flex-none">Mở</button>
            </form>
            {sp.loi && <p className="sub mb-2 text-bad">Chưa mở được cuộc trò chuyện. Đã chạy migration hộp thư nội bộ chưa?</p>}
            <ThreadList
              active={active?.id}
              empty="Chưa có tin nội bộ. Chọn đồng nghiệp ở trên để bắt đầu."
              items={team.map((t) => ({
                id: t.id,
                href: `${innerBase}&t=${t.id}`,
                name: t.other.name,
                avatar: t.other.avatar,
                sub: t.other.title,
                last: t.last ? `${t.last.mine ? "Bạn: " : ""}${t.last.body}` : null,
                at: t.last?.created_at ?? null,
                unread: t.id === active?.id ? 0 : Number(t.unread || 0),
              }))}
            />
          </aside>
          {active ? (
            <Conversation
              threadId={active.id}
              back={innerBase}
              send={teamSend}
              placeholder={`Nhắn ${active.other.name}…`}
              head={
                <>
                  <Avatar name={active.other.name} url={active.other.avatar} size={42} soft />
                  <span className="min-w-0">
                    <b className="block truncate font-semibold">{active.other.name}</b>
                    <span className="sub block truncate">{roleText(people.find((p) => p.user_id === active.other_id)?.roles ?? []) || active.other.title}</span>
                  </span>
                </>
              }
              messages={active.messages.map((m) => ({ id: m.id, body: m.body, mine: m.mine, created_at: m.created_at }))}
            />
          ) : (
            <section className="chatbox hide-m grid place-items-center text-center">
              <div>
                <span className="ricon mx-auto !size-14">
                  <Icon name="chat" size={22} />
                </span>
                <p className="mt-3 font-semibold">Chọn một cuộc trò chuyện</p>
                <p className="sub">Tin nội bộ chỉ hai người trong cuộc đọc được.</p>
              </div>
            </section>
          )}
        </div>
      </>
    );
  }

  const pick = sp.t && threads.some((t) => t.id === sp.t) ? sp.t : null;
  const active = pick ? await getStaffThread(pick) : null;
  const activeDone = threads.find((t) => t.id === active?.id)?.done ?? false;
  return (
    <>
      <PageHead icon="chat" color="pink" title="Tin nhắn" sub={`${session.zone === "coach" ? "Học viên nhắn riêng bạn" : "Học viên nhắn trung tâm"} · ${waiting} cần xử lý${unread ? ` · ${unread} tin chưa đọc` : ""}`} />
      {pulse}
      {tabs}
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
