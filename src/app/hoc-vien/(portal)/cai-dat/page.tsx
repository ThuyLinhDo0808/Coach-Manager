import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { AppearancePanel } from "@/components/appearance";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { NEXUSZONE_API_URL, NEXUSZONE_WEB_URL } from "@/lib/env";
import { getProgress } from "@/lib/student";
import { dmy, vnDate } from "@/lib/time";
import { setReminder, studentSignOut } from "../../actions";
import { DuprSyncButton } from "@/components/dupr-sync-button";
import { portalContext } from "../../_ui/context";

export const metadata = { title: "Cài đặt" };

const VIEWS = [
  ["ho-so", "Hồ sơ"],
  ["thong-bao", "Thông báo"],
  ["giao-dien", "Giao diện"],
  ["du-lieu", "Dữ liệu"],
] as const;

/** Cài đặt (mẫu Tutelo "Settings"): hồ sơ, thông báo, giao diện, dữ liệu của tôi. */
export default async function StudentSettings({ searchParams }: { searchParams: Promise<{ xem?: string }> }) {
  const sp = await searchParams;
  const { me, center, centers, who } = await portalContext();
  if (!center) return null;
  const view = VIEWS.some(([k]) => k === sp.xem) ? sp.xem! : "ho-so";
  const prog = (await getProgress()).find((p) => p.coach_id === center.coach_id);
  const remind = prog?.remind_email ?? true;
  const st = center.student;

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">
      <nav className="seg lg:!grid lg:!w-full lg:!rounded-[20px] lg:!p-2" aria-label="Cài đặt">
        {VIEWS.map(([k, label]) => (
          <Link key={k} href={`/hoc-vien/cai-dat?xem=${k}`} className={`${view === k ? "on" : ""} lg:!rounded-[14px] lg:!py-2.5`} aria-current={view === k ? "page" : undefined}>
            {label}
          </Link>
        ))}
      </nav>

      <div className="min-w-0 max-w-[760px]">
        {view === "ho-so" && (
          <div className="grid gap-7">
            <section className="flex items-center gap-4 rounded-[22px] bg-[var(--color-soft)] p-5">
              <Avatar name={who} size={72} soft />
              <div className="min-w-0">
                <b className="block truncate text-[20px] font-semibold">{st.full_name}</b>
                <span className="sub block truncate">{me.email}</span>
              </div>
            </section>
            <section>
              <h2 className="h2">Thông tin học viên</h2>
              {[
                ["Trung tâm", center.center_name],
                ["Trạng thái", st.status === "dang-hoc" ? "Đang học" : st.status === "tot-nghiep" ? "Đã tốt nghiệp" : st.status],
                ["DUPR lúc vào học", st.dupr_start ?? "—"],
                ["DUPR hiện tại", st.dupr_current ?? "—"],
                ["Gắn tài khoản từ", st.linked_at ? dmy(vnDate(st.linked_at), true) : "—"],
                ["Trung tâm đã gắn", centers.map((c) => c.center_name).join(", ")],
              ].map(([l, v]) => (
                <div key={String(l)} className="flex justify-between gap-4 border-b border-[var(--color-line)] py-3 text-[14px] last:border-0">
                  <span className="text-muted">{l}</span>
                  <b className="text-right font-medium">{v}</b>
                </div>
              ))}
            </section>
            <section className="rounded-[20px] bg-[var(--color-soft)] p-5">
              <b className="font-semibold">Điểm DUPR</b>
              <p className="sub mt-1">
                Điểm lấy theo DUPR ID trong hồ sơ NexusZone Play của bạn. Chưa có ID: mở NexusZone Play → Hồ sơ → điền DUPR ID, rồi bấm nút dưới.
              </p>
              <div className="mt-3">
                <DuprSyncButton
                  apiUrl={NEXUSZONE_API_URL}
                  label="Lấy điểm DUPR từ NexusZone"
                  emptyHint="Chưa có điểm mới. Kiểm tra hồ sơ NexusZone Play đã có DUPR ID (app DUPR → chia sẻ → Copy DUPR ID) và đã có điểm đôi."
                />
              </div>
            </section>
            <section className="rounded-[20px] bg-[var(--color-soft)] p-5">
              <b className="font-semibold">Đổi tên, ảnh, số điện thoại hay DUPR ID?</b>
              <p className="sub mt-1">Hồ sơ cá nhân dùng chung với tài khoản NexusZone. Sửa trên NexusZone Play, trung tâm sẽ nhận thông tin mới.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={NEXUSZONE_WEB_URL} target="_blank" rel="noopener noreferrer" className="btn primary">
                  Mở NexusZone Play
                </a>
                <form action={studentSignOut}>
                  <button className="btn">
                    <Icon name="out" size={15} /> Đăng xuất
                  </button>
                </form>
              </div>
            </section>
          </div>
        )}

        {view === "thong-bao" && (
          <div className="grid gap-6">
            <section>
              <h2 className="h2">Email nhắc lịch học</h2>
              <p className="sub mb-3">Tối hôm trước buổi học (19:00), trung tâm gửi email nhắc giờ học và sân tới {me.email}.</p>
              <ActionForm action={setReminder} className="flex flex-wrap items-center gap-3">
                <input type="hidden" name="coach_id" value={center.coach_id} />
                <input type="hidden" name="on" value={remind ? "0" : "1"} />
                <span className={`pill ${remind ? "good" : "n"}`}>{remind ? "Đang bật" : "Đang tắt"}</span>
                <Submit className={`btn ${remind ? "" : "primary"}`} pendingText="Đang lưu…">
                  {remind ? "Tắt email nhắc lịch" : "Bật email nhắc lịch"}
                </Submit>
              </ActionForm>
            </section>
            <section>
              <h2 className="h2">Trong khu học viên</h2>
              <ul className="grid gap-2 text-[14px] text-muted">
                <li className="flex gap-2"><Icon name="chat" size={16} /> Tin nhắn mới hiện chấm đỏ trên biểu tượng Tin nhắn và số trên chuông.</li>
                <li className="flex gap-2"><Icon name="cal" size={16} /> Buổi học bị đổi giờ / huỷ hiện ngay ở Lịch học.</li>
                <li className="flex gap-2"><Icon name="star" size={16} /> Nhận xét, điểm kỹ năng sau buổi hiện ở Tiến trình.</li>
              </ul>
            </section>
          </div>
        )}

        {view === "giao-dien" && <AppearancePanel />}

        {view === "du-lieu" && (
          <div className="grid gap-6">
            <section>
              <h2 className="h2">Tải dữ liệu của tôi</h2>
              <p className="sub mb-3">Một tệp JSON gồm hồ sơ học viên, các gói học, lịch 60 ngày, nhận xét của coach, tiến trình và danh sách trò chuyện.</p>
              <a href="/hoc-vien/du-lieu" className="btn primary" download>
                <Icon name="file" size={15} /> Tải về (.json)
              </a>
            </section>
            <section>
              <h2 className="h2">Gỡ tài khoản khỏi hồ sơ</h2>
              <p className="sub">Muốn gỡ tài khoản NexusZone khỏi hồ sơ học viên hoặc xoá dữ liệu, bạn nhắn trung tâm ở mục Tin nhắn.</p>
              <Link href="/hoc-vien/tin-nhan" className="btn mt-3">
                Nhắn trung tâm
              </Link>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
