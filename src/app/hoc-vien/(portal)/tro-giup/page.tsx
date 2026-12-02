import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { Icon } from "@/components/icon";
import { askCenter } from "../../actions";
import { portalContext } from "../../_ui/context";

export const metadata = { title: "Trợ giúp" };

const GUIDES: { icon: "cal" | "book" | "chat" | "qr" | "chart" | "gear"; title: string; href: string; text: string }[] = [
  { icon: "cal", title: "Đặt lịch học", href: "/hoc-vien/giang-vien", text: "Chọn coach, chọn khung giờ rảnh, gửi yêu cầu. Trung tâm gọi xác nhận học phí rồi xếp lịch." },
  { icon: "book", title: "Đăng ký khoá học", href: "/hoc-vien/khoa-hoc?xem=tim", text: "Tìm khoá, xem lớp đang tuyển và đặt chỗ ngay trên trang Khoá học." },
  { icon: "chat", title: "Nhắn tin", href: "/hoc-vien/tin-nhan", text: "Hỏi trung tâm hoặc nhắn riêng coach. Tin chưa đọc hiện chấm đỏ." },
  { icon: "qr", title: "Điểm danh bằng QR", href: "/hoc-vien/lich", text: "Đến sân, quét mã QR coach mở trên điện thoại để tự điểm danh có mặt." },
  { icon: "chart", title: "Xem tiến trình", href: "/hoc-vien/tien-trinh", text: "Giờ đã học, chuỗi tuần, DUPR và điểm kỹ năng sau mỗi buổi." },
  { icon: "gear", title: "Đổi giao diện", href: "/hoc-vien/cai-dat?xem=giao-dien", text: "Sáng / tối, màu chủ đạo, bo góc, mật độ — áp ngay." },
];

/** Trợ giúp (mẫu Tutelo "Help"): hướng dẫn nhanh, câu hỏi thường gặp, form hỏi trung tâm. */
export default async function StudentHelp() {
  const { center } = await portalContext();
  if (!center) return null;
  const faq: [string, string][] = [
    ["Báo nghỉ thế nào để không mất buổi?", `Vào Lịch học → Sắp diễn ra, bấm “Báo nghỉ” trước giờ học ít nhất ${center.notice_hours} giờ. Báo sau hạn vẫn được ghi nhưng tính như vắng.`],
    ["Buổi đã báo nghỉ có được học bù không?", "Có. Trung tâm sẽ xếp bạn vào buổi học bù; buổi bù hiện trong Lịch học như buổi thường."],
    ["Đặt lịch xong khi nào chắc chắn có lịch?", "Yêu cầu đặt lịch chuyển tới sale. Sale gọi xác nhận học phí và giờ học, xếp lớp xong thì buổi hiện ở Lịch học và tin nhắn báo lại cho bạn."],
    ["Số buổi còn lại tính ra sao?", "Mỗi buổi có mặt hoặc vắng (không báo trước) trừ một buổi trong gói. Buổi báo nghỉ đúng hạn không bị trừ."],
    ["DUPR của tôi cập nhật từ đâu?", "Từ tài khoản NexusZone Play (DUPR ID trong hồ sơ). Coach cũng ghi DUPR khi bạn hoàn thành khoá."],
    ["Lấy chứng nhận hoàn thành ở đâu?", "Khoá học → Chứng nhận. Mở chứng nhận rồi bấm In / Lưu PDF."],
  ];
  return (
    <div className="grid items-start gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid min-w-0 gap-9">
        <section>
          <h2 className="h2">Hướng dẫn nhanh</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {GUIDES.map((g) => (
              <Link key={g.title} href={g.href} className="flex flex-col gap-2 rounded-[20px] bg-[var(--color-soft)] p-4 transition-colors hover:bg-[var(--color-hover)]">
                <span className="ricon !size-10">
                  <Icon name={g.icon} size={17} />
                </span>
                <b className="font-semibold">{g.title}</b>
                <span className="sub">{g.text}</span>
              </Link>
            ))}
          </div>
        </section>
        <section className="faq">
          <h2 className="h2">Câu hỏi thường gặp</h2>
          {faq.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <div>{a}</div>
            </details>
          ))}
        </section>
      </div>
      <aside className="gpanel">
        <div>
          <h2 className="h2">Hỏi trung tâm</h2>
          <ActionForm action={askCenter} className="grid gap-3">
            <input type="hidden" name="coach_id" value={center.coach_id} />
            <div className="field">
              <label htmlFor="help_topic">Chủ đề</label>
              <select id="help_topic" name="topic" className="input">
                <option>Lịch học</option>
                <option>Học phí, thanh toán</option>
                <option>Khoá học</option>
                <option>Tài khoản</option>
                <option>Khác</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="help_body">Nội dung</label>
              <textarea id="help_body" name="body" className="input" required maxLength={1500} placeholder="Bạn cần trung tâm giúp gì?" />
            </div>
            <Submit className="btn primary w-fit" pendingText="Đang gửi…">
              Gửi câu hỏi
            </Submit>
          </ActionForm>
          <p className="sub mt-3">Trả lời hiện ở mục Tin nhắn, trong giờ làm việc.</p>
        </div>
      </aside>
    </div>
  );
}
