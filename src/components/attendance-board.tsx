import Link from "next/link";
import { markAttendance } from "@/app/quan-ly/_actions/teaching";
import { Icon } from "@/components/icon";
import type { Attendance, AttendanceStatus, SessionRow } from "@/lib/teaching";
import { dayLabel, vnDate, vnTime } from "@/lib/time";

export const ATT_CHOICES: { value: AttendanceStatus; label: string; cls: string }[] = [
  { value: "co-mat", label: "Check in", cls: "good" },
  { value: "vang", label: "Vắng mặt", cls: "bad" },
  { value: "bao-nghi", label: "Nghỉ có phép", cls: "warn" },
];

type Student = { id: string; full_name: string };

/** Nút chọn trạng thái điểm danh của một học viên trong một buổi (bấm lại nút đang chọn để bỏ). */
export function AttPick({ sessionId, studentId, cur, disabled }: { sessionId: string; studentId: string; cur: AttendanceStatus | undefined; disabled: boolean }) {
  return (
    <div className="attpick" role="group" aria-label="Điểm danh">
      {ATT_CHOICES.map((a) => (
        <form key={a.value} action={markAttendance}>
          <input type="hidden" name="session_id" value={sessionId} />
          <input type="hidden" name="student_id" value={studentId} />
          <input type="hidden" name="status" value={cur === a.value ? "" : a.value} />
          <button className={cur === a.value ? `on ${a.cls}` : ""} aria-pressed={cur === a.value} disabled={disabled}>
            {a.label}
          </button>
        </form>
      ))}
    </div>
  );
}

/**
 * Bảng điểm danh cả khoá (03/12/2026): mỗi buổi một nhóm dòng — Buổi · Thời gian · Nội dung · Họ tên học viên ·
 * Điểm danh (Check in / Vắng mặt / Nghỉ có phép) · Sửa. Buổi đang mở được tô nổi; buổi chưa tới không điểm danh được.
 */
export function AttendanceBoard({
  sessions,
  students,
  attendance,
  currentId,
  base,
  now,
  canEdit,
  canReschedule = true,
}: {
  sessions: SessionRow[];
  students: Student[];
  attendance: Attendance[];
  currentId: string;
  base: string;
  now: number;
  canEdit: boolean;
  /** Được dời / sửa buổi (quyền lịch trung tâm): không có thì không hiện bút sửa. */
  canReschedule?: boolean;
}) {
  const today = vnDate(new Date(now).toISOString());
  const attOf = (sid: string, stId: string) => attendance.find((a) => a.session_id === sid && a.student_id === stId);
  const live = sessions.filter((s) => s.status !== "huy");
  const past = live.filter((s) => new Date(s.ends_at).getTime() < now || s.status === "da-day");
  const marks = attendance.filter((a) => live.some((s) => s.id === a.session_id));
  const present = marks.filter((a) => a.status === "co-mat").length;
  const counted = marks.filter((a) => a.status === "co-mat" || a.status === "vang").length;
  const unmarked = past.filter((s) => students.some((st) => !attOf(s.id, st.id))).length;
  const n = (s: SessionRow) => (s.seq ? `Buổi ${s.seq}` : "Buổi");
  const open = (s: SessionRow) => s.status !== "huy" && vnDate(s.starts_at) <= today;
  const editHref = (s: SessionRow) => `${base}/lich-day/${s.id}?sua=1#sua`;
  const topic = (s: SessionRow) => s.topic || s.title || "—";

  return (
    <section className="card !p-0" id="diem-danh">
      <div className="attsum">
        <div>
          <h2 className="text-[18px] font-semibold">Bảng điểm danh</h2>
          <p className="sub">Bấm trạng thái để điểm danh; bấm lại để bỏ.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="pill n">
            Đã học <b className="num ml-1">{past.length}/{live.length}</b> buổi
          </span>
          <span className="pill n">
            Có mặt <b className="num ml-1">{counted ? Math.round((present / counted) * 100) : 0}%</b>
          </span>
          {unmarked > 0 && <span className="pill warn">{unmarked} buổi đã qua chưa điểm danh đủ</span>}
        </div>
      </div>

      {students.length === 0 ? (
        <p className="sub px-5 pb-5">Lớp chưa có học viên — thêm học viên ở trang lớp để điểm danh.</p>
      ) : (
        <>
          <div className="hide-m overflow-x-auto">
            <table className="tbl atttbl">
              <thead>
                <tr>
                  <th>Buổi</th>
                  <th>Thời gian</th>
                  <th>Nội dung</th>
                  <th>Họ tên học viên</th>
                  <th>Điểm danh</th>
                  {canReschedule && <th className="text-right!">Sửa</th>}
                </tr>
              </thead>
              {sessions.map((s) => {
                const cur = s.id === currentId;
                const d = vnDate(s.starts_at);
                return (
                  <tbody key={s.id} className={`${cur ? "is-cur" : ""} ${s.status === "huy" ? "is-off" : ""}`} id={cur ? "buoi-nay" : undefined}>
                    {students.map((st, i) => (
                      <tr key={st.id}>
                        {i === 0 && (
                          <>
                            <td rowSpan={students.length} className="whitespace-nowrap">
                              <Link href={`${base}/lich-day/${s.id}`} className="font-semibold">
                                {n(s)}
                              </Link>
                              {cur && <span className="pill lime ml-1.5">Buổi này</span>}
                              {s.is_free && <span className="pill n ml-1.5">Tặng</span>}
                            </td>
                            <td rowSpan={students.length} className="whitespace-nowrap">
                              <div>{dayLabel(d)}</div>
                              <div className="text-[13px] text-faint num">
                                {vnTime(s.starts_at)}–{vnTime(s.ends_at)}
                              </div>
                            </td>
                            <td rowSpan={students.length} className="max-w-[260px]">
                              <span className="line-clamp-2">{topic(s)}</span>
                            </td>
                          </>
                        )}
                        <td className="whitespace-nowrap font-medium">{st.full_name}</td>
                        <td>
                          {s.status === "huy" ? (
                            <span className="text-faint">Buổi đã huỷ</span>
                          ) : !open(s) ? (
                            <span className="text-faint">Chưa tới buổi</span>
                          ) : canEdit ? (
                            <AttPick sessionId={s.id} studentId={st.id} cur={attOf(s.id, st.id)?.status} disabled={false} />
                          ) : (
                            <span>{ATT_CHOICES.find((a) => a.value === attOf(s.id, st.id)?.status)?.label ?? "—"}</span>
                          )}
                        </td>
                        {i === 0 && canReschedule && (
                          <td rowSpan={students.length} className="text-right">
                            <Link href={editHref(s)} className="iconbtn ml-auto" title={`Sửa ${n(s).toLowerCase()}`} aria-label={`Sửa ${n(s).toLowerCase()}`}>
                              <Icon name="pen" size={15} />
                            </Link>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                );
              })}
            </table>
          </div>

          {/* Điện thoại: mỗi buổi một khối, học viên xếp dưới. */}
          <div className="only-m grid gap-2.5 px-4 pb-4">
            {sessions.map((s) => {
              const cur = s.id === currentId;
              return (
                <div key={s.id} className={`attcard ${cur ? "is-cur" : ""} ${s.status === "huy" ? "is-off" : ""}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <b className="font-semibold">{n(s)}</b>
                      <span className="text-[13px] text-faint">
                        {" "}
                        · {dayLabel(vnDate(s.starts_at))} · {vnTime(s.starts_at)}–{vnTime(s.ends_at)}
                      </span>
                      <div className="truncate text-[13.5px] text-muted">{topic(s)}</div>
                    </div>
                    {canReschedule && <Link href={editHref(s)} className="iconbtn" aria-label={`Sửa ${n(s).toLowerCase()}`}>
                      <Icon name="pen" size={15} />
                    </Link>}
                  </div>
                  {s.status === "huy" || !open(s) ? (
                    <p className="mt-1.5 text-[13px] text-faint">{s.status === "huy" ? "Buổi đã huỷ" : "Chưa tới buổi"}</p>
                  ) : (
                    <div className="mt-2 grid gap-2">
                      {students.map((st) => (
                        <div key={st.id} className="grid gap-1.5">
                          <span className="text-[14px] font-medium">{st.full_name}</span>
                          {canEdit ? (
                            <AttPick sessionId={s.id} studentId={st.id} cur={attOf(s.id, st.id)?.status} disabled={false} />
                          ) : (
                            <span>{ATT_CHOICES.find((a) => a.value === attOf(s.id, st.id)?.status)?.label ?? "—"}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
