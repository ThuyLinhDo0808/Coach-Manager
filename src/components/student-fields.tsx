import { CloserSelect } from "@/components/closer-select";
import { GENDERS } from "@/lib/labels";
import { LEVELS } from "@/lib/teaching";
import type { Member } from "@/lib/types";
import { SHOW_PERSONAL } from "@/lib/privacy";

export type StudentDefaults = {
  full_name?: string;
  birth_date?: string | null;
  gender?: string | null;
  phone?: string | null;
  area?: string | null;
  level_start?: number | null;
  class_id?: string | null;
  /** Tên người giới thiệu (thành viên đội hoặc người ngoài). */
  referrer?: string | null;
  closer_id?: string | null;
};

/**
 * Các ô thông tin học viên, dùng chung cho Thêm học viên và Sửa học viên (02/12/2026):
 * Họ tên · Ngày sinh · Giới tính / Điện thoại · Khu vực · Trình độ đầu vào / Lớp · Người giới thiệu · Saler.
 * Người giới thiệu: chọn thành viên đội hoặc gõ tên người ngoài; có người giới thiệu thì họ nhận 2%, Saler còn 8%.
 */
export function StudentFields({
  p,
  members,
  classes,
  d = {},
  classLocked,
}: {
  /** Tiền tố id các ô (một trang có thể có nhiều form). */
  p: string;
  members: Member[];
  classes: { id: string; title: string }[];
  d?: StudentDefaults;
  /** Lý do không đổi được lớp (đã học ở lớp này). */
  classLocked?: string | null;
}) {
  const names = [...new Set(members.map((m) => m.display_name).filter((x): x is string => Boolean(x)))];
  const cls = d.class_id && !classes.some((c) => c.id === d.class_id) ? [...classes, { id: d.class_id, title: "Lớp hiện tại" }] : classes;
  return (
    <div className="grid gap-3.5 md:grid-cols-3">
      <div className="field">
        <label htmlFor={`${p}_name`}>Họ tên học viên *</label>
        <input id={`${p}_name`} name="full_name" required className="input" defaultValue={d.full_name ?? ""} maxLength={80} />
      </div>
      {SHOW_PERSONAL ? (
        <div className="field">
          <label htmlFor={`${p}_birth`}>Ngày sinh</label>
          <input id={`${p}_birth`} name="birth_date" type="date" className="input" defaultValue={d.birth_date ?? ""} />
        </div>
      ) : (
        <input type="hidden" name="birth_date" value={d.birth_date ?? ""} />
      )}
      <div className="field">
        <label htmlFor={`${p}_gender`}>Giới tính</label>
        <select id={`${p}_gender`} name="gender" className="input" defaultValue={d.gender ?? ""}>
          <option value="">Chưa rõ</option>
          {GENDERS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      {SHOW_PERSONAL ? (
        <div className="field">
          <label htmlFor={`${p}_phone`}>Điện thoại</label>
          <input id={`${p}_phone`} name="phone" type="tel" className="input" defaultValue={d.phone ?? ""} />
        </div>
      ) : (
        <input type="hidden" name="phone" value={d.phone ?? ""} />
      )}
      <div className="field">
        <label htmlFor={`${p}_area`}>Khu vực</label>
        <input id={`${p}_area`} name="area" className="input" maxLength={80} placeholder="Ví dụ Cầu Giấy, Hà Nội" defaultValue={d.area ?? ""} />
      </div>
      <div className="field">
        <label htmlFor={`${p}_level`}>Trình độ đầu vào</label>
        <select id={`${p}_level`} name="level_start" className="input" defaultValue={d.level_start != null ? String(Number(d.level_start)) : ""}>
          <option value="">Chưa chấm</option>
          {LEVELS.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </div>
      <div className="field">
        <label htmlFor={`${p}_class`}>Lớp</label>
        <select id={`${p}_class`} name="class_id" className="input" defaultValue={d.class_id ?? ""} disabled={Boolean(classLocked)}>
          <option value="">Chưa xếp lớp</option>
          {cls.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        {classLocked && (
          <>
            <input type="hidden" name="class_id" value={d.class_id ?? ""} />
            <span className="text-[12px] text-faint">{classLocked}</span>
          </>
        )}
      </div>
      <div className="field">
        <label htmlFor={`${p}_ref`}>Người giới thiệu</label>
        <input
          id={`${p}_ref`}
          name="referrer"
          className="input"
          list={`${p}_ref_list`}
          maxLength={80}
          placeholder="Không có"
          defaultValue={d.referrer ?? ""}
          autoComplete="off"
        />
        <datalist id={`${p}_ref_list`}>
          {names.map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <span className="text-[12px] text-faint">Có người giới thiệu: họ nhận 2%, Saler còn 8%.</span>
      </div>
      <div className="field">
        <label htmlFor={`${p}_closer`}>Saler</label>
        <CloserSelect id={`${p}_closer`} plain members={members} defaultValue={d.closer_id} />
      </div>
    </div>
  );
}
