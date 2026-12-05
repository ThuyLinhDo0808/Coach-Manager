import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { PageHead } from "@/components/admin-shell";
import { MaybeLink } from "@/components/maybe-link";
import { canOpen } from "@/lib/access";
import { AttendanceBoard } from "@/components/attendance-board";
import { Avatar } from "@/components/avatar";
import { FeedbackForm } from "@/components/feedback-form";
import { Icon } from "@/components/icon";
import { markAttendance, rainReschedule, recordTrialFee, updateSession } from "@/app/quan-ly/_actions/teaching";
import { getSettings } from "@/lib/settings";
import { CheckinQr } from "@/components/checkin-qr";
import { headers } from "next/headers";
import { dong } from "@/lib/money";
import { requirePerm } from "@/lib/auth";
import { type AttendanceStatus } from "@/lib/teaching";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import { dayLabel, dmy, nowMs, vnDate, vnTime } from "@/lib/time";

export const metadata = { title: "Buổi học" };

const ATT: { value: AttendanceStatus; label: string; color: string }[] = [
  { value: "co-mat", label: "Có mặt", color: "var(--color-good)" },
  { value: "vang", label: "Vắng", color: "var(--color-bad)" },
  { value: "bao-nghi", label: "Báo nghỉ", color: "var(--color-warn)" },
];

export default async function BuoiHocPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ hv?: string; sua?: string; xong?: string; doi?: string; nx?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const session = await requirePerm("diem-danh", "lich-trung-tam");
  const Z = session.base;
  const t = await teachingFor(session);
  const s = await t.sessionById(id);
  if (!s) notFound();
  // Buổi của khoá học (03/12/2026): làm việc ở trang khoá học — điểm danh / sửa buổi mở bằng popup.
  // Trang này chỉ còn phần Nhận xét (?nx=1); trợ giảng (không xem được trang khoá) vẫn dùng trang buổi như cũ.
  const toHub = Boolean(s.class_id) && s.kind === "day" && session.perms.includes("lop");
  const cls = s.class_id ? await t.classById(s.class_id) : null;
  // Nhận xét học viên chỉ ở khu Coach, và chỉ người đứng lớp buổi đó viết — dạy thay thì người dạy thay viết;
  // trợ giảng / coach chính của lớp không viết thay (chủ sản phẩm 05/12/2026). Khu Quản lý chỉ điểm danh hộ.
  const teacher = s.teacher_id ?? cls?.main_coach_id ?? null;
  const canFeedback = session.zone === "coach" && teacher === session.userId;
  const feedbackOnly = toHub && canFeedback && Boolean(sp.nx || sp.hv || sp.xong);
  if (toHub && !feedbackOnly) redirect(`${Z}/khoa-hoc/${s.class_id}?${sp.sua ? "sua" : "dd"}=${id}`);
  const [venues, attendance, feedback, videos] = await Promise.all([t.venues(), t.attendanceOfSession(id), t.feedbackOfSession(id), t.videos()]);
  // Danh sách học viên qua hàm session_roster: chỉ tên + số buổi, không có SĐT / học phí / ghi chú (trợ giảng dùng được).
  // Buổi bù riêng (không gắn lớp) cũng có danh sách: học viên học bù.
  const roster = s.class_id || s.kind === "bu" ? await t.roster(id) : [];
  const students = roster.map((r) => ({ id: r.student_id, full_name: r.full_name }));
  const classSessions = s.class_id ? await t.sessionsOfClass(s.class_id) : [];
  // Bảng điểm danh cả khoá: buổi của lớp (không gồm học thử / học bù riêng).
  const board = Boolean(cls) && s.kind === "day";
  const boardSessions = classSessions.filter((x) => x.kind === "day");
  const boardAttendance = board ? await t.attendanceOfSessions(boardSessions.map((x) => x.id)) : [];
  const classStudents = students.filter((st) => !roster.find((r) => r.student_id === st.id)?.makeup);
  // Học viên học bù ở buổi này không nằm trong bảng của lớp: điểm danh riêng bên dưới.
  const listStudents = board ? students.filter((st) => !classStudents.includes(st)) : students;
  const people = peopleOf(await t.members());
  const personName = (uid: string | null) => people.find((p) => p.id === uid)?.name ?? null;
  const canAssign = session.perms.includes("phan-cong");
  const canReschedule = session.perms.includes("lich-trung-tam");
  const canSeeStudents = session.perms.includes("hoc-vien");
  const total = classSessions.filter((x) => x.status !== "huy").length;
  const venue = venues.find((v) => v.id === s.venue_id);
  const date = vnDate(s.starts_at);
  const present = attendance.filter((a) => a.status === "co-mat");
  const attOf = (sid: string) => attendance.find((a) => a.student_id === sid)?.status;
  const fbOf = (sid: string) => feedback.find((f) => f.student_id === sid) ?? null;
  const fbTargets = students.filter((st) => attOf(st.id) === "co-mat");
  const current = fbTargets.find((st) => st.id === sp.hv) ?? fbTargets.find((st) => !fbOf(st.id)) ?? fbTargets[0] ?? null;
  const nextStudent = current ? (fbTargets.find((st) => st.id !== current.id && !fbOf(st.id)) ?? null) : null;
  const title =
    s.kind === "hoc-thu" ? `Học thử${s.title ? ` · ${s.title}` : ""}` : s.kind === "bu" ? (s.title ?? "Học bù") : `${cls?.title ?? "Buổi học"}${s.seq ? ` · buổi ${s.seq}/${total}` : ""}`;
  const isMakeup = (sid: string) => roster.some((r) => r.student_id === sid && r.makeup);
  const replaced = s.replaces_session_id ? classSessions.find((x) => x.id === s.replaces_session_id) : null;
  // Điểm danh QR: link mở trang tự điểm danh ở khu học viên.
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "coach.nexuszone.vn"}`;
  const checkinUrl = s.checkin_code ? `${origin}/hoc-vien/diem-danh/${id}?ma=${s.checkin_code}` : null;
  const showQr = s.status !== "huy" && s.kind !== "hoc-thu" && session.perms.includes("diem-danh");

  return (
    <>
      <PageHead
        icon="cal"
        color="cyan"
        title={title}
        sub={[`${dayLabel(date)} · ${vnTime(s.starts_at)} – ${vnTime(s.ends_at)}`, venue ? [venue.name, venue.address].filter(Boolean).join(", ") : null, s.status === "huy" ? "ĐÃ HUỶ" : null].filter(Boolean).join(" · ")}
      >
        {venue?.maps_url && (
          <a href={venue.maps_url} target="_blank" rel="noopener noreferrer" className="btn sm glass">
            <Icon name="map" size={16} /> Bản đồ
          </a>
        )}
        {cls && canOpen(session, `${Z}/khoa-hoc/${cls.id}`) && <Link href={`${Z}/khoa-hoc/${cls.id}`} className="btn sm glass">{feedbackOnly ? "Về khoá học" : "Xem lớp"}</Link>}
        {canReschedule && !feedbackOnly && <Link href={`${Z}/lich-day/${id}?sua=1#sua`} className="btn sm glass">Dời / sửa</Link>}
      </PageHead>

      {!feedbackOnly && (
      <>
      {sp.doi && (
        <div className="card mb-4 text-[13px] font-semibold text-good" role="status">
          Đã huỷ buổi cũ và tạo buổi thay này. Học viên thấy lịch mới ở khu học viên; nhớ nhắn nhóm lớp.
        </div>
      )}
      {(s.status === "huy" && s.cancel_reason) || replaced ? (
        <div className="card mb-4 text-[13px]">
          {s.status === "huy" && s.cancel_reason && <div>Lý do huỷ: <b>{s.cancel_reason}</b></div>}
          {replaced && (
            <div>
              Buổi thay cho{" "}
              <Link href={`${Z}/lich-day/${replaced.id}`} className="font-semibold text-navy underline underline-offset-2">
                {dmy(vnDate(replaced.starts_at))} {vnTime(replaced.starts_at)}
              </Link>{" "}
              (đã huỷ{replaced.cancel_reason ? `: ${replaced.cancel_reason}` : ""}).
            </div>
          )}
        </div>
      ) : null}

      {sp.sua && canReschedule && (
        <form action={updateSession} id="sua" className="card mb-4 grid grid-cols-2 items-end gap-3 md:grid-cols-5">
          <input type="hidden" name="id" value={id} />
          <div className="field"><label htmlFor="u_date">Ngày</label><input id="u_date" name="date" type="date" required className="input" defaultValue={date} /></div>
          <div className="field"><label htmlFor="u_time">Giờ</label><input id="u_time" name="time" type="time" required className="input" defaultValue={vnTime(s.starts_at)} /></div>
          <div className="field"><label htmlFor="u_min">Phút</label><input id="u_min" name="minutes" inputMode="numeric" className="input" defaultValue={Math.round((new Date(s.ends_at).getTime() - new Date(s.starts_at).getTime()) / 60000)} /></div>
          <div className="field">
            <label htmlFor="u_venue">Sân</label>
            <select id="u_venue" name="venue_id" className="input" defaultValue={s.venue_id ?? ""}>
              <option value="">Chưa chọn</option>
              {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <button className="btn navy flex-1">Lưu</button>
            <Link href={`${Z}/lich-day/${id}`} className="btn ghost">Đóng</Link>
          </div>
        </form>
      )}

      {showQr && (
        <CheckinQr sessionId={id} code={s.checkin_code ?? null} url={checkinUrl} checkedIn={attendance.filter((a) => a.checked_in_at).length} total={students.length} active={new Date(s.ends_at).getTime() + 30 * 60_000 > nowMs()} />
      )}

      {board && (
        <div className="mb-4">
          <AttendanceBoard sessions={boardSessions} students={classStudents} attendance={boardAttendance} currentId={id} base={Z} now={nowMs()} canEdit={session.perms.includes("diem-danh")} canReschedule={canReschedule} />
          {s.status !== "huy" && s.status !== "da-day" && classStudents.length > 0 && new Date(s.starts_at).getTime() <= nowMs() && (
            <form action={updateSession} className="mt-3 flex flex-wrap items-center justify-end gap-3">
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="status" value="da-day" />
              <span className="text-[13px] text-faint">Điểm danh xong buổi {s.seq ?? ""}: {present.length}/{students.length} check in</span>
              <button className="btn sm primary">Hoàn tất buổi {s.seq ?? ""}</button>
            </form>
          )}
          {s.status === "da-day" && <p className="mt-3 text-right text-[13px] font-semibold text-good">Buổi {s.seq ?? ""} đã hoàn tất.</p>}
        </div>
      )}

      <div className={`grid items-start gap-4 ${board ? "md:grid-cols-2" : "md:grid-cols-[1fr_1.5fr]"}`}>
        <section className="card">
          <h2 className="h2">Nội dung buổi{s.seq ? ` ${s.seq}` : ""}</h2>
          <form action={updateSession} className="grid gap-2.5">
            <input type="hidden" name="id" value={id} />
            <input name="topic" className="input font-bold" placeholder="Chủ đề buổi học" defaultValue={s.topic ?? ""} aria-label="Chủ đề" />
            <textarea name="plan" className="input" style={{ minHeight: 120 }} placeholder={"Mỗi dòng một việc, ví dụ:\nKhởi động bước chân 10 phút\nVolley chặn bóng thấp, 3 × 20 quả"} defaultValue={s.plan ?? ""} aria-label="Giáo án buổi" />
            <button className="btn sm ghost w-fit"><Icon name="pen" size={15} /> Lưu nội dung</button>
          </form>
        </section>
        <section className="card">
          <h2 className="h2">Người dạy &amp; thao tác buổi</h2>
          <div className="grid gap-1 text-[13px]">
            <div>
              Người dạy: <b>{personName(s.teacher_id) ?? "chưa phân công"}</b>
              {cls && s.teacher_id && cls.main_coach_id && s.teacher_id !== cls.main_coach_id && <span className="pill warn ml-1.5">Dạy thay {personName(cls.main_coach_id)}</span>}
            </div>
            <div>Trợ giảng: <b>{personName(s.assistant_id) ?? "không có"}</b></div>
            {canAssign && (
              <form action={updateSession} className="mt-1.5 grid grid-cols-[1fr_1fr_auto] gap-2">
                <input type="hidden" name="id" value={id} />
                <select name="teacher_id" className="input" style={{ height: 36, fontSize: 13 }} defaultValue={s.teacher_id ?? ""} aria-label="Người dạy buổi này">
                  <option value="">Chưa phân công</option>
                  {withRole(people, "coach", "chu").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <select name="assistant_id" className="input" style={{ height: 36, fontSize: 13 }} defaultValue={s.assistant_id ?? ""} aria-label="Trợ giảng buổi này">
                  <option value="">Không trợ giảng</option>
                  {withRole(people, "tro-giang").map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <button className="btn sm ghost">Đổi</button>
              </form>
            )}
            <p className="text-xs text-faint">Tiền dạy của buổi tính cho người dạy thực tế (kể cả dạy thay).</p>
          </div>
          <div className="divide-row mt-3 flex flex-wrap gap-2 pt-3">
            {!canReschedule ? null : s.status !== "huy" ? (
              <>
                <form action={updateSession}>
                  <input type="hidden" name="id" value={id} />
                  <input type="hidden" name="status" value="huy" />
                  <button className="btn sm danger">Huỷ buổi</button>
                </form>
                {s.kind === "day" && s.class_id && s.status === "du-kien" && session.perms.includes("lop-sua") && (
                  <details className="w-full">
                    <summary className="btn sm ghost inline-flex cursor-pointer list-none">Huỷ do mưa / sân đóng · dời buổi</summary>
                    <form action={rainReschedule} className="mt-2 grid gap-2">
                      <input type="hidden" name="session_id" value={id} />
                      <input name="reason" className="input" maxLength={200} defaultValue="Mưa / sân đóng" aria-label="Lý do huỷ" />
                      <p className="text-xs text-faint">Huỷ buổi này và thêm một buổi thay cùng giờ tuần sau (lớp đã có buổi hôm đó thì thêm sau buổi cuối của lớp một tuần). Học viên báo nghỉ buổi này được gỡ báo nghỉ.</p>
                      <button className="btn sm navy w-fit">Huỷ và dời buổi</button>
                    </form>
                  </details>
                )}
              </>
            ) : (
              <form action={updateSession}>
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="status" value="du-kien" />
                <button className="btn sm ghost">Mở lại buổi</button>
              </form>
            )}
            {s.kind === "hoc-thu" && session.perms.includes("tuyen-sinh") && (() => {
              const r = getSettings(session.coach.settings).rules;
              if (s.trial_fee_paid) return <span className="pill good">Đã thu phí học thử {dong(s.trial_fee_paid)}</span>;
              if (r.trial_mode !== "co-phi" || r.trial_fee <= 0 || s.status === "huy") return null;
              return (
                <form action={recordTrialFee}>
                  <input type="hidden" name="session_id" value={id} />
                  <button className="btn sm navy">Ghi đã thu phí học thử {dong(r.trial_fee)}</button>
                </form>
              );
            })()}
            {s.lead_id && session.perms.includes("tuyen-sinh") && <Link href={`${Z}/nhu-cau?id=${s.lead_id}#chi-tiet`} className="btn sm ghost">Xem nhu cầu</Link>}
          </div>
        </section>

        {(!board || listStudents.length > 0) && (
        <section className="card md:col-span-2">
          <h2 className="h2">
            <span>{board ? "Học bù ở buổi này" : `Điểm danh · ${present.length}/${students.length} có mặt`}</span>
            {board ? null : s.status === "da-day" ? (
              <span className="pill good">Đã hoàn tất</span>
            ) : s.status !== "huy" && students.length > 0 ? (
              <form action={updateSession}>
                <input type="hidden" name="id" value={id} />
                <input type="hidden" name="status" value="da-day" />
                <button className="btn sm primary">Hoàn tất buổi</button>
              </form>
            ) : null}
          </h2>
          {students.length === 0 && (
            <div className="text-muted">
              {s.kind === "hoc-thu"
                ? "Buổi học thử: không cần điểm danh. Sau buổi, mở nhu cầu để chốt hoặc ghi chú."
                : s.kind === "bu"
                  ? "Buổi bù chưa có học viên. Xếp học bù ở trang học viên (mục Học bù)."
                  : "Lớp chưa có học viên. Thêm học viên ở trang lớp."}
            </div>
          )}
          {listStudents.map((st) => {
            const r = roster.find((x) => x.student_id === st.id);
            const left = r?.sessions_total != null ? Math.max(r.sessions_total - r.used, 0) : null;
            const cur = attOf(st.id);
            const self = attendance.find((a) => a.student_id === st.id && a.by_student && (a.status === "bao-nghi" || a.late));
            return (
              <div key={st.id} className="divide-row flex flex-wrap items-center gap-2.5 py-3">
                <Avatar name={st.full_name} soft />
                <MaybeLink href={canSeeStudents && `${Z}/hoc-vien/${st.id}`} className="min-w-[120px] flex-1">
                  <b>{st.full_name}</b>
                  <div className="text-[13px] text-faint">{left != null ? `Còn ${left} buổi` : "Trả theo buổi"}</div>
                  {self && (
                    <div className="text-[13px] font-semibold text-warn">
                      {self.late ? "Báo muộn (đang tính vắng)" : "Tự báo nghỉ"}{self.note ? `: ${self.note}` : ""}
                    </div>
                  )}
                  {isMakeup(st.id) && <span className="pill n mt-0.5">Học bù</span>}
                  {(() => {
                    const at = attendance.find((a) => a.student_id === st.id)?.checked_in_at;
                    return at ? <span className="pill good mt-0.5 ml-1">Quét QR {vnTime(at)}</span> : null;
                  })()}
                </MaybeLink>
                <div className="flex gap-1.5">
                  {ATT.map((a) => (
                    <form key={a.value} action={markAttendance}>
                      <input type="hidden" name="session_id" value={id} />
                      <input type="hidden" name="student_id" value={st.id} />
                      <input type="hidden" name="status" value={cur === a.value ? "" : a.value} />
                      <button className="btn sm" aria-pressed={cur === a.value} style={{ height: 40, ...(cur === a.value ? { background: a.color, color: "#fff" } : { background: "var(--color-soft)", color: "var(--color-muted)" }) }}>
                        {a.label}
                      </button>
                    </form>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
        )}
      </div>

      </>
      )}

      {session.zone === "coach" && !canFeedback && teacher && (
        <p className="sub mt-4">Nhận xét học viên buổi này do {personName(teacher) ?? "coach đứng lớp"} viết.</p>
      )}

      {feedbackOnly && fbTargets.length === 0 && canFeedback && (
        <div className="card text-muted">Chưa có học viên check in ở buổi này — điểm danh trước rồi viết nhận xét.</div>
      )}

      {canFeedback && fbTargets.length > 0 && current && (
        <section className="card mt-4" id="nhan-xet">
          <h2 className="h2">
            <span>Nhận xét sau buổi · {current.full_name}</span>
            <span className="text-[13px] font-medium text-faint">{fbTargets.filter((st) => fbOf(st.id)).length}/{fbTargets.length} đã viết</span>
          </h2>
          {fbTargets.length > 1 && (
            <div className="mb-3 flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
              {fbTargets.map((st) => (
                <Link key={st.id} href={`${Z}/lich-day/${id}?hv=${st.id}#nhan-xet`} scroll={false} className={`chip ${st.id === current.id ? "on" : ""}`}>
                  {fbOf(st.id) && <Icon name="check" size={14} />}
                  {st.full_name}
                </Link>
              ))}
            </div>
          )}
          {sp.xong && <div className="mb-3 text-[13px] font-semibold text-good" role="status">Đã lưu nhận xét cho cả lớp.</div>}
          <FeedbackForm key={current.id} sessionId={id} studentId={current.id} nextStudentId={nextStudent?.id ?? null} existing={fbOf(current.id)} videos={videos} />
        </section>
      )}
    </>
  );
}
