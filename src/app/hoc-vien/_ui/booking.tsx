import { ActionForm, Submit } from "@/components/action-form";
import type { PublicFreeSlot } from "@/lib/data";
import { bookLesson } from "../actions";
import { hhmm, WEEKDAYS } from "./helpers";

/**
 * Form đặt lịch (mẫu Tutelo "Book online"): chọn giờ rảnh (hoặc lớp đang tuyển) + ngày muốn bắt đầu + ghi chú.
 * Gửi thành nhu cầu ở Tuyển sinh và tin nhắn cho coach; sale gọi xác nhận rồi xếp lịch (không tự tạo buổi).
 */
export function BookingForm({
  coachId,
  staff,
  slots = [],
  classId,
  defaultSlot,
  defaultDate,
  needPhone,
  venueName,
  submitLabel = "Gửi yêu cầu đặt lịch",
}: {
  coachId: string;
  staff?: string | null;
  slots?: PublicFreeSlot[];
  classId?: string;
  defaultSlot?: string;
  defaultDate?: string;
  needPhone: boolean;
  venueName?: (id: string | null) => string | undefined;
  submitLabel?: string;
}) {
  const k = `b${(classId ?? staff ?? "c").slice(0, 8)}`;
  return (
    <ActionForm action={bookLesson} className="grid gap-3">
      <input type="hidden" name="coach_id" value={coachId} />
      {staff && <input type="hidden" name="staff" value={staff} />}
      {classId && <input type="hidden" name="class_id" value={classId} />}
      {!classId && (
        <div className="field">
          <label htmlFor={`${k}_slot`}>Khung giờ</label>
          <select id={`${k}_slot`} name="slot" className="input" defaultValue={defaultSlot ?? slots[0]?.id ?? ""} required>
            {slots.map((s) => (
              <option key={s.id} value={s.id}>
                {WEEKDAYS[s.weekday]} · {hhmm(s.start_time)}–{hhmm(s.end_time)}
                {venueName?.(s.venue_id) ? ` · ${venueName(s.venue_id)}` : ""}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="field">
          <label htmlFor={`${k}_date`}>Muốn bắt đầu từ</label>
          <input id={`${k}_date`} name="date" type="date" className="input" defaultValue={defaultDate} />
        </div>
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
