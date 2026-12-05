import { ActionForm, Submit } from "@/components/action-form";
import { type FreeTime, startOptions } from "@/lib/free-times";
import { dayLabel } from "@/lib/time";
import { bookLesson } from "../actions";

/**
 * Form đặt lịch (mẫu Tutelo "Book online"): chọn giờ trống của coach + thời lượng (hoặc lớp đang tuyển + ngày muốn bắt đầu) + ghi chú.
 * Giờ trống = khung giờ dạy − khoá lịch − buổi đang dạy (database tính), không còn "lịch rảnh" riêng.
 * Gửi thành nhu cầu ở Tuyển sinh và tin nhắn cho coach; sale gọi xác nhận rồi xếp lịch (không tự tạo buổi).
 */
export function BookingForm({
  coachId,
  staff,
  free = [],
  classId,
  defaultStart,
  defaultDate,
  needPhone,
  submitLabel = "Gửi yêu cầu đặt lịch",
}: {
  coachId: string;
  staff?: string | null;
  free?: FreeTime[];
  classId?: string;
  defaultStart?: string;
  defaultDate?: string;
  needPhone: boolean;
  submitLabel?: string;
}) {
  const k = `b${(classId ?? staff ?? "c").slice(0, 8)}`;
  const opts = classId ? [] : startOptions(free);
  const days = [...new Set(opts.map((o) => o.date))];
  if (!classId && !opts.length) return <p className="sub">Coach chưa có giờ trống trong 2 tuần tới. Bạn nhắn tin để hẹn lịch nhé.</p>;
  return (
    <ActionForm action={bookLesson} className="grid gap-3">
      <input type="hidden" name="coach_id" value={coachId} />
      {staff && <input type="hidden" name="staff" value={staff} />}
      {classId && <input type="hidden" name="class_id" value={classId} />}
      {!classId && (
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_120px]">
          <div className="field">
            <label htmlFor={`${k}_start`}>Giờ bắt đầu</label>
            <select id={`${k}_start`} name="start" className="input" defaultValue={opts.some((o) => o.iso === defaultStart) ? defaultStart : opts[0]?.iso} required>
              {days.map((d) => (
                <optgroup key={d} label={dayLabel(d)}>
                  {opts
                    .filter((o) => o.date === d)
                    .map((o) => (
                      <option key={o.iso} value={o.iso}>
                        {dayLabel(d).split(",")[0]} {d.slice(8, 10)}/{d.slice(5, 7)} · {o.time}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${k}_min`}>Thời lượng</label>
            <select id={`${k}_min`} name="minutes" className="input" defaultValue="60">
              <option value="60">60 phút</option>
              <option value="90">90 phút</option>
              <option value="120">120 phút</option>
            </select>
          </div>
        </div>
      )}
      <div className={`grid gap-3 ${classId ? "sm:grid-cols-2" : ""}`}>
        {classId && (
          <div className="field">
            <label htmlFor={`${k}_date`}>Muốn bắt đầu từ</label>
            <input id={`${k}_date`} name="date" type="date" className="input" defaultValue={defaultDate} />
          </div>
        )}
        <div className="field">
          <label htmlFor={`${k}_phone`}>Số điện thoại{needPhone ? " *" : " (nếu trung tâm chưa có)"}</label>
          <input id={`${k}_phone`} name="phone" type="tel" inputMode="tel" className="input" placeholder="0912 345 678" required={needPhone} />
        </div>
      </div>
      <div className="field">
        <label htmlFor={`${k}_note`}>Ghi chú cho trung tâm</label>
        <textarea id={`${k}_note`} name="note" className="input" maxLength={500} placeholder="Ví dụ: muốn học kèm 1-1, trình độ mới bắt đầu…" />
      </div>
      <Submit className="btn primary w-fit" pendingText="Đang gửi…">
        {submitLabel}
      </Submit>
      <p className="sub">Đây là yêu cầu: trung tâm sẽ gọi xác nhận học phí và xếp lịch, bạn theo dõi trả lời ở Tin nhắn.</p>
    </ActionForm>
  );
}
