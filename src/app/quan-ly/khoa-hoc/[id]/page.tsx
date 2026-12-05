import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHead } from "@/components/admin-shell";
import { ATT_CHOICES, AttPick } from "@/components/attendance-board";
import { Avatar } from "@/components/avatar";
import { CheckinQr } from "@/components/checkin-qr";
import { CloserSelect } from "@/components/closer-select";
import { ConfirmButton } from "@/components/form-kit";
import { Icon } from "@/components/icon";
import { PlanPicker } from "@/components/plan-picker";
import { Popup } from "@/components/popup";
import { TeacherPick } from "@/components/teacher-pick";
import {
  addSession,
  createStudent,
  cancelClass,
  deleteClass,
  enrollStudent,
  rainReschedule,
  reorderClassSessions,
  holdEnrollment,
  unenroll,
  updateClass,
  updateEnrollment,
  updateSession,
} from "@/app/quan-ly/_actions/teaching";
import { requirePerm } from "@/lib/auth";
import { getPlanChoices } from "@/lib/coach-plans";
import { formatVnd } from "@/lib/format";
import { GENDERS } from "@/lib/labels";
import { attendanceOf, CLASS_STATUSES, overlaps, renumberSessions, sessionsLeft, type SessionRow } from "@/lib/teaching";
import { FREE_PLAN, planGroups } from "@/lib/plan-options";
import { durationLabel } from "@/lib/teach-price";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import type { Member } from "@/lib/types";
import { dayLabel, nowMs, vnDate, vnTime } from "@/lib/time";
import { SHOW_PERSONAL } from "@/lib/privacy";

export const metadata = { title: "Khoá học" };

type SP = { loi?: string; dd?: string; sua?: string; them?: string; hv?: string; info?: string; buoi?: string; doi?: string };

const ENROLL_LABEL: Record<string, [string, string]> = {
  "dang-hoc": ["Đang học", "good"],
  "tot-nghiep": ["Tốt nghiệp", "lime"],
  "bao-luu": ["Bảo lưu", "warn"],
};

/**
 * Trang khoá học (03/12/2026) — một trang làm hết việc của khoá: số liệu (tiến độ, buổi tới, có mặt, học phí),
 * học viên, danh sách buổi (mỗi buổi một dòng + tình hình điểm danh). Điểm danh, sửa / dời buổi, thêm học viên,
 * sửa đăng ký, sửa thông tin lớp, thêm buổi đều mở bằng popup (?dd=, ?sua=, ?them=, ?hv=, ?info=, ?buoi=).
 */
export default async function KhoaHocPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const { id } = await params;
  const sp = await searchParams;
  const session = await requirePerm("lop");
  const Z = session.base;
  const t = await teachingFor(session);
  const cls = await t.classById(id);
  if (!cls) notFound();
  const [sessions, enrollments, venues, courses, allStudents, members] = await Promise.all([
    t.sessionsOfClass(id), t.enrollmentsOfClass(id), t.venues(), t.courses(), t.students(), t.members(),
  ]);
  const [attendance, plans] = await Promise.all([
    t.attendanceOfSessions(sessions.map((s) => s.id)),
    // Giáo án của khoá: chọn trong popup "Thông tin khoá học" (trước ở Đội ngũ › Phân công khoá, bỏ 04/12/2026).
    sp.info && session.perms.includes("lop-sua") ? getPlanChoices(session.coach.id) : null,
  ]);
  const people = peopleOf(members);
  const coachPeople = withRole(people, "coach", "chu");
  const planValue = cls.plan_free ? FREE_PLAN : cls.coach_plan_id ? `coach:${cls.coach_plan_id}` : `center:${cls.course_plan_id ?? ""}`;
  const personName = (uid: string | null) => people.find((p) => p.id === uid)?.name ?? null;
  const perms = session.perms;
  const canEdit = perms.includes("lop-sua");
  const canMark = perms.includes("diem-danh");
  const canReschedule = perms.includes("lich-trung-tam");
  const canAssign = perms.includes("phan-cong");
  // Khu Coach: màn hình dạy học (điểm danh, QR, nhận xét). Khu Quản lý: màn hình tổng hợp — điểm danh hộ coach, không nhận xét.
  const coachZone = session.zone === "coach";
  const closerMembers = members.map((m) => ({ ...m, role: m.role as Member["role"], roles: m.roles ?? undefined }));
  const here = `${Z}/khoa-hoc/${id}`;
  const now = nowMs();
  const today = vnDate();

  const active = enrollments.filter((e) => e.status !== "nghi");
  const studentOf = (sid: string) => allStudents.find((s) => s.id === sid);
  const classStudents = active.map((e) => studentOf(e.student_id)).filter((s): s is NonNullable<typeof s> => Boolean(s));
  const notEnrolled = allStudents.filter((s) => !active.some((e) => e.student_id === s.id) && s.status !== "da-nghi");
  const daySessions = sessions.filter((s) => s.kind === "day");
  const live = daySessions.filter((s) => s.status !== "huy");
  // Ô giáo án: lọc theo khoá học / thời lượng / số buổi; giáo án khoá đang dùng luôn hiện (kể cả "tự chọn" cũ).
  const classPlanOptions = (p: NonNullable<typeof plans>) => {
    const groups = planGroups(p, coachPeople).map((g) => ({ ...g, options: g.options.map((o) => (o.value === planValue ? { ...o, always: true } : o)) }));
    if (planValue === "center:") groups[0].options.unshift({ value: "center:", label: "Giáo án trung tâm · tự chọn theo số buổi (đang dùng)", always: true });
    return groups;
  };
  const done = live.filter((s) => s.status === "da-day").length;
  const free = live.filter((s) => s.is_free).length;
  const venue = venues.find((v) => v.id === cls.venue_id);
  const course = courses.find((c) => c.id === cls.course_id);
  const sessionIds = new Set(sessions.map((s) => s.id));
  // Buổi đã huỷ không trừ vào gói.
  const liveIds = new Set(sessions.filter((s) => s.status !== "huy").map((s) => s.id));
  const marks = attendance.filter((a) => sessionIds.has(a.session_id));
  const present = marks.filter((a) => a.status === "co-mat").length;
  const counted = marks.filter((a) => a.status === "co-mat" || a.status === "vang").length;
  const isOpen = (s: SessionRow) => s.status !== "huy" && vnDate(s.starts_at) <= today;
  const ongoing = live.find((s) => new Date(s.starts_at).getTime() <= now && new Date(s.ends_at).getTime() >= now);
  const next = ongoing ?? live.find((s) => new Date(s.ends_at).getTime() > now && s.status !== "da-day");
  const todays = live.find((s) => vnDate(s.starts_at) === today);
  const remaining = live.filter((s) => s.status === "du-kien" && new Date(s.ends_at).getTime() > now).length;
  const packageSize = course?.session_count ?? live.length;
  const used = done > 0 || marks.length > 0;
  const n = (s: SessionRow) => (s.seq ? `Buổi ${s.seq}` : "Buổi");
  const coach = personName(cls.main_coach_id);
  // Khoá bị dời buổi trước khi có đánh số tự động: thứ tự lệch ngày hoặc hai buổi trùng giờ.
  const outOfOrder = renumberSessions(daySessions).length > 0;
  const clashes = live.filter((a) => live.some((b) => b.id !== a.id && overlaps(a, b)));

  // Popup đang mở.
  const ddS = sp.dd ? sessions.find((s) => s.id === sp.dd) : undefined;
  const suaS = sp.sua ? sessions.find((s) => s.id === sp.sua) : undefined;
  const hvE = sp.hv ? active.find((e) => e.id === sp.hv) : undefined;
  const roster = ddS ? await t.roster(ddS.id) : [];
  // Nhận xét sau buổi (04/12/2026, chủ sản phẩm): khu Quản lý thấy buổi / học viên nào coach chưa nhận xét — khớp với
  // việc cần xử lý "Buổi đã dạy chưa nhận xét đủ" (src/lib/todo.ts: học viên có mặt mà chưa có nhận xét).
  const ended = daySessions.filter((s) => s.status !== "huy" && new Date(s.ends_at).getTime() < now);
  const [fbAll, ddFeedback] = await Promise.all([t.feedbackOfSessions(ended.map((s) => s.id)), ddS ? t.feedbackOfSession(ddS.id) : Promise.resolve([])]);
  const noFeedback = (s: SessionRow) =>
    new Date(s.ends_at).getTime() < now && s.status !== "huy"
      ? marks.filter((a) => a.session_id === s.id && a.status === "co-mat" && !fbAll.some((f) => f.session_id === s.id && f.student_id === a.student_id)).length
      : 0;
  let checkinUrl: string | null = null;
  if (ddS?.checkin_code) {
    const h = await headers();
    const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? "coach.nexuszone.vn"}`;
    checkinUrl = `${origin}/hoc-vien/diem-danh/${ddS.id}?ma=${ddS.checkin_code}`;
  }

  return (
    <>
      <PageHead
        icon="book"
        color="indigo"
        title={cls.title}
        sub={[course?.title, coach ? `Coach ${coach}` : null, venue?.name, cls.schedule_text, cls.is_recruiting && ["sap-dien-ra", "dang-dien-ra"].includes(cls.status) ? "Đang tuyển sinh trên Academy" : null].filter(Boolean).join(" · ")}
      >
        {canEdit && (
          <Link href={`${here}?info=1`} scroll={false} className="btn sm glass">
            <Icon name="pen" size={15} /> Sửa thông tin
          </Link>
        )}
      </PageHead>

      {sp.doi && (
        <div className="card mb-4 text-[13px] font-semibold text-good" role="status">
          Đã huỷ buổi và thêm buổi thay; các buổi đã đánh số lại theo ngày. Nhớ nhắn nhóm lớp.
        </div>
      )}
      {sp.loi && !sp.sua && (
        <div className="card mb-4 text-[13px] font-semibold text-bad" role="alert">
          {sp.loi === "xoa" ? "Không xoá được: khoá học đã có buổi dạy, điểm danh hoặc thu chi. Bấm “Huỷ khoá học” ở cuối trang để giữ số liệu." : sp.loi}
        </div>
      )}

      {canEdit && (outOfOrder || clashes.length > 0) && (
        <div className="card mb-4 flex flex-wrap items-center justify-between gap-3 text-[13.5px]" role="alert">
          <span>
            {outOfOrder && <b className="text-warn">Thứ tự buổi đang lệch với ngày học. </b>}
            {clashes.length > 0 && (
              <b className="text-bad">
                Trùng giờ: {clashes.map((x) => `${n(x)} (${dayLabel(vnDate(x.starts_at))} ${vnTime(x.starts_at)})`).join(", ")} — bấm ✎ để dời sang ngày khác.{" "}
              </b>
            )}
            {outOfOrder && <span className="text-muted">Sắp xếp lại: buổi sớm nhất là Buổi 1, nội dung giữ theo thứ tự buổi.</span>}
          </span>
          {outOfOrder && (
            <form action={reorderClassSessions}>
              <input type="hidden" name="class_id" value={cls.id} />
              <input type="hidden" name="back" value={here} />
              <button className="btn sm primary">Sắp xếp lại thứ tự buổi</button>
            </form>
          )}
        </div>
      )}

      <div className="kpis">
        <div className="kpi card">
          <div className="l">Tiến độ</div>
          <div className="v num">
            {done}/{live.length}
          </div>
          <div className="s">buổi đã dạy{free ? ` · ${free} buổi tặng` : ""}</div>
        </div>
        <div className="kpi card">
          <div className="l">{ongoing ? "Đang dạy" : "Buổi tới"}</div>
          <div className="v">{next ? n(next) : "—"}</div>
          <div className="s truncate">{next ? `${vnDate(next.starts_at) === today ? "Hôm nay" : dayLabel(vnDate(next.starts_at))} ${vnTime(next.starts_at)}–${vnTime(next.ends_at)}` : "Đã dạy hết các buổi"}</div>
        </div>
        <div className="kpi card">
          <div className="l">Có mặt</div>
          <div className="v num">{counted ? `${Math.round((present / counted) * 100)}%` : "—"}</div>
          <div className="s">
            {present}/{counted} lượt đã điểm danh
          </div>
        </div>
        <div className="kpi card">
          <div className="l">Học phí khoá học / học viên</div>
          <div className="v num">{cls.price != null ? formatVnd(cls.price) : "—"}</div>
          <div className="s truncate">
            {[cls.price_per_session ? `${formatVnd(cls.price_per_session)} × ${cls.paid_sessions ?? live.length - free} buổi` : null, free ? `tặng ${free} buổi` : null].filter(Boolean).join(" · ") || "—"}
          </div>
        </div>
      </div>

      <section className="card mb-4">
        <h2 className="h2">
          <span>
            Học viên <span className="font-normal text-faint">{active.filter((e) => e.status === "dang-hoc").length}{cls.max_students ? `/${cls.max_students}` : ""}</span>
          </span>
          {canEdit && (
            <Link href={`${here}?them=1`} scroll={false} className="btn sm">
              <Icon name="plus" size={14} /> Thêm học viên
            </Link>
          )}
        </h2>
        {active.length === 0 ? (
          <p className="text-muted">Khoá chưa có học viên.{canEdit ? " Bấm “Thêm học viên” để xếp vào khoá." : ""}</p>
        ) : (
          <div className="grid gap-2.5 md:grid-cols-2">
            {active.map((e) => {
              const st = studentOf(e.student_id);
              if (!st) return null;
              const left = sessionsLeft(e.sessions_total, attendanceOf(e, attendance, (sid) => (liveIds.has(sid) ? id : null)));
              const [label, tone] = ENROLL_LABEL[e.status] ?? ["—", "n"];
              const closer = personName(e.closer_id);
              return (
                <div key={e.id} className="flex items-center gap-3 rounded-[16px] bg-[var(--color-soft)] p-3">
                  <Avatar name={st.full_name} />
                  <Link href={`${Z}/hoc-vien/${st.id}`} className="min-w-0 flex-1">
                    <b className="block truncate font-semibold">{st.full_name}</b>
                    <span className="block truncate text-[13px] text-faint">
                      {[left != null && e.sessions_total ? `Còn ${left}/${e.sessions_total} buổi` : "Trả theo buổi", closer ? `Chốt: ${closer}` : "Chưa có người chốt"].join(" · ")}
                    </span>
                  </Link>
                  <span className={`pill ${tone}`}>{label}</span>
                  {canEdit && (
                    <Link href={`${here}?hv=${e.id}`} scroll={false} className="iconbtn" aria-label={`Sửa đăng ký của ${st.full_name}`}>
                      <Icon name="more" size={16} />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="card !p-0" id="buoi-hoc">
        <h2 className="h2 px-5 pt-5">
          <span>
            Buổi học &amp; điểm danh <span className="font-normal text-faint">{done}/{live.length} đã dạy</span>
          </span>
          {canEdit && (
            <Link href={`${here}?buoi=1`} scroll={false} className="btn sm">
              <Icon name="plus" size={14} /> Thêm buổi
            </Link>
          )}
        </h2>
        {daySessions.length === 0 && <p className="sub px-5 pb-5">Khoá chưa có buổi nào.</p>}
        {daySessions.length > 0 && (
          <div className="hide-m flex gap-x-4 px-5 pb-2 pt-1 text-[12.5px] font-medium text-faint">
            <span className="w-[72px]">Buổi</span>
            <span className="w-[150px]">Ngày giờ</span>
            <span className="w-[310px]">Coach phụ trách{canAssign ? " (đổi = dạy thay)" : ""}</span>
            <span className="flex-1">Nội dung · điểm danh</span>
          </div>
        )}
        <div className="grid">
          {daySessions.map((s) => {
            const cur = s.id === todays?.id;
            const open = isOpen(s);
            const att = classStudents.map((st) => marks.find((a) => a.session_id === s.id && a.student_id === st.id)?.status);
            const tally = ATT_CHOICES.map((c) => [c, att.filter((a) => a === c.value).length] as const).filter(([, k]) => k > 0);
            const missing = att.filter((a) => !a).length;
            const teacherId = s.teacher_id ?? cls.main_coach_id;
            const sub = !!s.teacher_id && s.teacher_id !== cls.main_coach_id;
            return (
              <div
                key={s.id}
                id={`buoi-${s.id}`}
                className={`flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--color-line)] px-5 py-2.5 ${cur ? "bg-[color-mix(in_oklab,var(--color-lime)_14%,var(--color-card))]" : ""} ${s.status === "huy" ? "text-faint" : ""}`}
              >
                <b className="font-semibold md:w-[72px]">{n(s)}</b>
                <span className={`num text-[13.5px] text-muted md:w-[150px] ${s.status === "huy" ? "line-through" : ""}`}>
                  {dayLabel(vnDate(s.starts_at))} · {vnTime(s.starts_at)}
                </span>
                <span className="flex min-w-0 items-center gap-1.5 max-md:basis-full md:w-[310px]">
                  <span className="only-m text-[12.5px] text-faint">Coach:</span>
                  {canAssign ? (
                    <TeacherPick sessionId={s.id} value={teacherId ?? ""} mainId={cls.main_coach_id} people={coachPeople} back={`${here}#buoi-${s.id}`} label={`Coach phụ trách ${n(s).toLowerCase()}`} disabled={s.status === "huy"} />
                  ) : (
                    <span className="truncate text-[13.5px]">{personName(teacherId) ?? <span className="text-faint">—</span>}</span>
                  )}
                  {sub && <span className="pill warn flex-none">Dạy thay</span>}
                </span>
                <span className="min-w-0 basis-full truncate md:flex-1 md:basis-0">
                  {s.topic || s.title || (cls.plan_free ? <span className="text-faint">Nội dung do coach chủ động</span> : "—")}
                  {s.is_free && <span className="pill n ml-1.5">Tặng</span>}
                  {cur && <span className="pill lime ml-1.5">Hôm nay</span>}
                </span>
                <span className="flex flex-1 flex-wrap gap-1 md:flex-none">
                  {s.status === "huy" ? (
                    <span className="text-[13px]">Đã huỷ{s.cancel_reason ? ` · ${s.cancel_reason}` : ""}</span>
                  ) : !open ? (
                    <span className="text-[13px] text-faint">Chưa tới buổi</span>
                  ) : classStudents.length === 0 ? null : (
                    <>
                      {tally.map(([c, k]) => (
                        <span key={c.value} className={`pill ${c.cls}`}>
                          {k} {c.label.toLowerCase()}
                        </span>
                      ))}
                      {missing > 0 && <span className="pill n">{missing} chưa điểm danh</span>}
                      {noFeedback(s) > 0 && <span className="pill warn">{noFeedback(s)} chưa nhận xét</span>}
                      {s.status === "da-day" && <span className="pill lime">Đã hoàn tất</span>}
                    </>
                  )}
                </span>
                <span className="inline-flex gap-1.5">
                  {open && canMark && (
                    <Link href={`${here}?dd=${s.id}`} scroll={false} className={`btn sm ${s.status !== "da-day" && (cur || missing > 0) ? "primary" : ""}`}>
                      Điểm danh
                    </Link>
                  )}
                  {(canReschedule || canAssign) && (
                    <Link href={`${here}?sua=${s.id}`} scroll={false} className="iconbtn" aria-label={`Sửa ${n(s).toLowerCase()}`}>
                      <Icon name="pen" size={15} />
                    </Link>
                  )}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {canEdit && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1">
          <span className="text-[13px] text-faint">
            {cls.status === "huy"
              ? "Khoá đã huỷ: các buổi chưa diễn ra đã huỷ, học viên chuyển “Đã nghỉ”."
              : used
                ? "Khoá đã dạy hoặc đã điểm danh nên không xoá được — huỷ khoá để giữ số liệu."
                : `Xoá khoá tạo nhầm: xoá luôn ${live.length} buổi và ${active.length} học viên đã xếp (hồ sơ học viên vẫn giữ).`}
          </span>
          {used && (
            <form action={cancelClass}>
              <input type="hidden" name="id" value={cls.id} />
              <input type="hidden" name="back" value={here} />
              {cls.status === "huy" ? (
                <>
                  <input type="hidden" name="mode" value="mo-lai" />
                  <ConfirmButton message="Mở lại khoá? Buổi đã huỷ và học viên đã nghỉ không tự khôi phục — mở lại từng buổi và xếp lại học viên." className="btn sm ghost">
                    Mở lại khoá
                  </ConfirmButton>
                </>
              ) : (
                <ConfirmButton message={`Huỷ khoá học "${cls.title}"? Các buổi chưa diễn ra sẽ huỷ, học viên chuyển “Đã nghỉ” và không còn thấy gói này ở khu học viên. Buổi đã dạy, điểm danh, thu chi giữ nguyên.`} className="btn sm ghost text-bad">
                  Huỷ khoá học
                </ConfirmButton>
              )}
            </form>
          )}
          {!used && (
            <form action={deleteClass}>
              <input type="hidden" name="id" value={cls.id} />
              <ConfirmButton message={`Xoá khoá học "${cls.title}"? Các buổi trên lịch và danh sách học viên của lớp sẽ bị xoá, không hoàn tác được.`} className="btn sm ghost text-bad">
                Xoá khoá học
              </ConfirmButton>
            </form>
          )}
        </div>
      )}

      {/* ---------------- Popup: điểm danh một buổi ---------------- */}
      {ddS && (
        <Popup
          closeHref={here}
          title={`${coachZone ? "Điểm danh" : "Điểm danh hộ coach ·"} ${n(ddS).toLowerCase()} · ${vnDate(ddS.starts_at) === today ? "Hôm nay" : dayLabel(vnDate(ddS.starts_at))} ${vnTime(ddS.starts_at)}–${vnTime(ddS.ends_at)}`}
          sub={ddS.topic || undefined}
        >
          {roster.length === 0 ? (
            <p className="text-muted">Buổi này chưa có học viên.</p>
          ) : (
            <div className="grid gap-2">
              {roster.map((r) => {
                const a = marks.find((x) => x.session_id === ddS.id && x.student_id === r.student_id);
                const fb = ddFeedback.find((f) => f.student_id === r.student_id);
                const needFb = a?.status === "co-mat" && new Date(ddS.ends_at).getTime() < now;
                return (
                  <div key={r.student_id} className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-[14px] bg-[var(--color-soft)] p-3">
                    <Avatar name={r.full_name} />
                    <div className="min-w-0 flex-1">
                      <b className="block truncate font-semibold">{r.full_name}</b>
                      <span className="block text-[12.5px] text-faint">
                        {[r.sessions_total != null ? `Còn ${Math.max(r.sessions_total - r.used, 0)} buổi` : "Trả theo buổi", r.makeup ? "Học bù" : null, a?.checked_in_at ? `Quét QR ${vnTime(a.checked_in_at)}` : null, a?.by_student && a.status === "bao-nghi" ? "Tự báo nghỉ" : null]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </div>
                    {canMark && ddS.status !== "huy" ? (
                      <AttPick sessionId={ddS.id} studentId={r.student_id} cur={a?.status} disabled={false} />
                    ) : (
                      <span>{ATT_CHOICES.find((c) => c.value === a?.status)?.label ?? "—"}</span>
                    )}
                    {(needFb || fb) && (
                      <div className="basis-full border-t border-[var(--color-line)] pt-2 text-[13px]">
                        {fb ? (
                          <>
                            <span className="pill good">Đã nhận xét</span>
                            {fb.comment && <span className="mt-1 block text-muted">“{fb.comment}”</span>}
                          </>
                        ) : (
                          <span className="pill warn">Chưa nhận xét</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {(() => {
            if (new Date(ddS.ends_at).getTime() >= now) return !coachZone ? <p className="mt-2.5 text-[13px] text-faint">Trung tâm điểm danh hộ coach; nhận xét học viên do coach viết ở khu Coach sau buổi.</p> : null;
            const shown = roster.filter((r) => marks.some((a) => a.session_id === ddS.id && a.student_id === r.student_id && a.status === "co-mat"));
            const doneFb = shown.filter((r) => ddFeedback.some((f) => f.student_id === r.student_id)).length;
            const who = personName(ddS.teacher_id ?? cls.main_coach_id) ?? "Coach";
            if (!shown.length) return <p className="mt-2.5 text-[13px] text-faint">Chưa có học viên có mặt — điểm danh trước, coach nhận xét sau.</p>;
            return (
              <p className={`mt-2.5 text-[13px] ${doneFb < shown.length ? "font-semibold text-warn" : "text-faint"}`}>
                Nhận xét: {doneFb}/{shown.length} học viên có mặt
                {doneFb < shown.length ? ` · ${who} chưa nhận xét ${shown.length - doneFb} học viên` : " · đủ"}
                {!coachZone ? " (coach viết ở khu Coach)" : ""}
              </p>
            );
          })()}
          {/* Nội dung buổi (05/12/2026): coach ghi chủ đề + việc đã dạy ngay trong popup điểm danh (trang buổi riêng chuyển về đây). */}
          {coachZone && canMark && ddS.status !== "huy" && (
            <form action={updateSession} className="mt-3 grid gap-2 rounded-[14px] border border-[var(--color-line)] p-3">
              <input type="hidden" name="id" value={ddS.id} />
              <input type="hidden" name="back" value={`${here}?dd=${ddS.id}`} />
              <label htmlFor="dd_topic" className="text-[13px] font-medium">Nội dung {n(ddS).toLowerCase()}</label>
              <input id="dd_topic" name="topic" className="input" maxLength={200} placeholder="Chủ đề buổi học" defaultValue={ddS.topic ?? ""} />
              <textarea name="plan" className="input" style={{ minHeight: 80 }} maxLength={2000} placeholder={"Mỗi dòng một việc, ví dụ:\nKhởi động bước chân 10 phút\nVolley chặn bóng thấp, 3 × 20 quả"} defaultValue={ddS.plan ?? ""} aria-label="Việc trong buổi" />
              <button className="btn sm ghost w-fit"><Icon name="pen" size={14} /> Lưu nội dung</button>
            </form>
          )}
          {coachZone && (
          <div className="mt-3">
            <CheckinQr
              sessionId={ddS.id}
              code={ddS.checkin_code ?? null}
              url={checkinUrl}
              checkedIn={marks.filter((a) => a.session_id === ddS.id && a.checked_in_at).length}
              total={roster.length}
              active={new Date(ddS.ends_at).getTime() + 30 * 60_000 > now}
            />
          </div>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
            {coachZone && (ddS.teacher_id ?? cls.main_coach_id) === session.userId && (
              <Link href={`${Z}/lich-day/${ddS.id}?nx=1#nhan-xet`} className="btn sm ghost mr-auto">
                <Icon name="pen" size={14} /> Nhận xét học viên
              </Link>
            )}
            {ddS.status === "da-day" ? (
              <span className="pill good">Buổi đã hoàn tất</span>
            ) : ddS.status !== "huy" && roster.length > 0 && new Date(ddS.starts_at).getTime() <= now ? (
              <form action={updateSession}>
                <input type="hidden" name="id" value={ddS.id} />
                <input type="hidden" name="status" value="da-day" />
                <input type="hidden" name="back" value={here} />
                <button className="btn primary">Hoàn tất buổi</button>
              </form>
            ) : null}
          </div>
        </Popup>
      )}

      {/* ---------------- Popup: sửa / dời buổi ---------------- */}
      {suaS && (
        <Popup closeHref={here} title={`Sửa ${n(suaS).toLowerCase()} · ${dayLabel(vnDate(suaS.starts_at))}`} sub="Dời ngày: các buổi tự đánh số lại theo ngày, nội dung giữ theo thứ tự buổi.">
          {sp.loi && (
            <p className="mb-3 rounded-[12px] bg-[var(--color-soft)] px-3 py-2 text-[13px] font-semibold text-bad" role="alert">
              {sp.loi}
            </p>
          )}
          <form action={updateSession} className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <input type="hidden" name="id" value={suaS.id} />
            <input type="hidden" name="back" value={here} />
            {canReschedule && (
              <>
                <div className="field">
                  <label htmlFor="u_date">Ngày</label>
                  <input id="u_date" name="date" type="date" required className="input" defaultValue={vnDate(suaS.starts_at)} />
                </div>
                <div className="field">
                  <label htmlFor="u_time">Giờ bắt đầu</label>
                  <input id="u_time" name="time" type="time" required className="input" defaultValue={vnTime(suaS.starts_at)} />
                </div>
                <div className="field">
                  <label htmlFor="u_min">Thời lượng (phút)</label>
                  <input id="u_min" name="minutes" inputMode="numeric" className="input" defaultValue={Math.round((new Date(suaS.ends_at).getTime() - new Date(suaS.starts_at).getTime()) / 60000)} />
                </div>
                <div className="field col-span-2 md:col-span-3">
                  <label htmlFor="u_venue">Sân</label>
                  <select id="u_venue" name="venue_id" className="input" defaultValue={suaS.venue_id ?? ""}>
                    <option value="">Chưa chọn</option>
                    {venues.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
            <div className="field col-span-2 md:col-span-3">
              <label htmlFor="u_topic">Nội dung buổi</label>
              <input id="u_topic" name="topic" className="input" maxLength={200} defaultValue={suaS.topic ?? ""} />
            </div>
            {canAssign && (
              <>
                <div className="field">
                  <label htmlFor="u_tg">Trợ giảng</label>
                  <select id="u_tg" name="assistant_id" className="input" defaultValue={suaS.assistant_id ?? ""}>
                    <option value="">Không có</option>
                    {withRole(people, "tro-giang").map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
            <div className="col-span-2 flex items-end justify-end md:col-span-1">
              <button className="btn primary w-full">Lưu</button>
            </div>
          </form>
          {canReschedule && (
            <div className="divide-row mt-4 grid gap-2 pt-3">
              <div className="flex flex-wrap gap-2">
                {suaS.status !== "huy" ? (
                  <form action={updateSession}>
                    <input type="hidden" name="id" value={suaS.id} />
                    <input type="hidden" name="status" value="huy" />
                    <input type="hidden" name="back" value={here} />
                    <button className="btn sm danger">Huỷ buổi</button>
                  </form>
                ) : (
                  <form action={updateSession}>
                    <input type="hidden" name="id" value={suaS.id} />
                    <input type="hidden" name="status" value="du-kien" />
                    <input type="hidden" name="back" value={here} />
                    <button className="btn sm ghost">Mở lại buổi</button>
                  </form>
                )}
              </div>
              {suaS.status === "du-kien" && canEdit && (
                <details>
                  <summary className="btn sm ghost inline-flex cursor-pointer list-none">Huỷ do mưa / sân đóng · dời buổi</summary>
                  <form action={rainReschedule} className="mt-2 grid gap-2">
                    <input type="hidden" name="session_id" value={suaS.id} />
                    <input name="reason" className="input" maxLength={200} defaultValue="Mưa / sân đóng" aria-label="Lý do huỷ" />
                    <p className="text-xs text-faint">Huỷ buổi này và thêm buổi thay cùng giờ tuần sau (hôm đó lớp đã có buổi thì thêm sau buổi cuối một tuần). Nội dung giữ theo thứ tự buổi.</p>
                    <button className="btn sm navy w-fit">Huỷ và dời buổi</button>
                  </form>
                </details>
              )}
            </div>
          )}
        </Popup>
      )}

      {/* ---------------- Popup: thêm học viên ---------------- */}
      {sp.them && canEdit && (
        <Popup closeHref={here} title="Thêm học viên vào khoá" width={560}>
          {notEnrolled.length > 0 && (
            <form action={enrollStudent} className="grid gap-2.5">
              <input type="hidden" name="class_id" value={cls.id} />
              <input type="hidden" name="back" value={here} />
              <div className="field">
                <label htmlFor="e_st">Học viên có sẵn</label>
                <select id="e_st" name="student_id" required className="input" defaultValue="">
                  <option value="" disabled>
                    Chọn học viên…
                  </option>
                  {notEnrolled.map((s) => (
                    <option key={s.id} value={s.id}>
                      {[s.full_name, SHOW_PERSONAL ? s.phone : null].filter(Boolean).join(" · ")}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-[1fr_auto] gap-2">
                <CloserSelect members={closerMembers} defaultValue={session.userId} />
                <button className="btn primary">Thêm vào khoá</button>
              </div>
            </form>
          )}
          <div className="divide-row mt-4 pt-3">
            <b className="mb-2 block text-[14px] font-semibold">Học viên mới</b>
            <ActionForm action={createStudent} className="grid gap-3 md:grid-cols-2">
              <input type="hidden" name="class_id" value={cls.id} />
              <div className="field md:col-span-2">
                <label htmlFor="n_name">Họ tên *</label>
                <input id="n_name" name="full_name" required className="input" maxLength={80} />
              </div>
              {SHOW_PERSONAL && (
                <div className="field">
                  <label htmlFor="n_phone">Số điện thoại</label>
                  <input id="n_phone" name="phone" type="tel" className="input" />
                </div>
              )}
              <div className="field">
                <label htmlFor="n_gender">Giới tính</label>
                <select id="n_gender" name="gender" className="input" defaultValue="">
                  <option value="">Chưa rõ</option>
                  {GENDERS.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field md:col-span-2">
                <label>Người chốt (nhận 10% mỗi buổi học viên học)</label>
                <CloserSelect members={closerMembers} defaultValue={session.userId} plain />
              </div>
              <div className="flex justify-end md:col-span-2">
                <Submit className="btn primary">Lưu và thêm vào khoá</Submit>
              </div>
            </ActionForm>
          </div>
          {done > 0 && packageSize > remaining && (
            <p className="mt-3 rounded-[12px] bg-warnbg px-3 py-2 text-[13px] text-warn">
              Khoá chỉ còn {remaining} buổi, gói mặc định {packageSize} buổi: sửa số buổi của đăng ký sau khi thêm, thêm buổi hoặc xếp học bù.
            </p>
          )}
        </Popup>
      )}

      {/* ---------------- Popup: sửa đăng ký một học viên ---------------- */}
      {hvE && canEdit && (
        <Popup closeHref={here} title={studentOf(hvE.student_id)?.full_name ?? "Học viên"} sub={`${ENROLL_LABEL[hvE.status]?.[0] ?? ""} · học phí, số buổi, người chốt, bảo lưu`} width={560}>
          <form action={updateEnrollment} className="grid gap-3 md:grid-cols-2">
            <input type="hidden" name="id" value={hvE.id} />
            <input type="hidden" name="back" value={here} />
            <div className="field">
              <label htmlFor="h_price">Học phí gói (đ)</label>
              <input id="h_price" name="price" inputMode="numeric" className="input num" defaultValue={hvE.price ?? ""} />
            </div>
            <div className="field">
              <label htmlFor="h_total">Số buổi của gói</label>
              <input id="h_total" name="sessions_total" inputMode="numeric" className="input num" defaultValue={hvE.sessions_total ?? ""} />
            </div>
            <div className="field">
              <label htmlFor="h_pps">Hoặc phí mỗi buổi (đ)</label>
              <input id="h_pps" name="price_per_session" inputMode="numeric" className="input num" defaultValue={hvE.price_per_session ?? ""} />
            </div>
            <div className="field">
              <label>Người chốt</label>
              <CloserSelect members={closerMembers} defaultValue={hvE.closer_id} plain />
            </div>
            <div className="flex justify-end md:col-span-2">
              <button className="btn primary">Lưu</button>
            </div>
          </form>
          <div className="divide-row mt-4 flex flex-wrap items-center justify-between gap-2 pt-3">
            <Link href={`${Z}/hoc-vien/${hvE.student_id}`} className="btn sm ghost">
              Mở hồ sơ học viên
            </Link>
            <span className="flex flex-wrap gap-2">
            {(hvE.status === "dang-hoc" || hvE.status === "bao-luu") && (
              <form action={holdEnrollment}>
                <input type="hidden" name="id" value={hvE.id} />
                <input type="hidden" name="back" value={here} />
                <input type="hidden" name="status" value={hvE.status === "bao-luu" ? "dang-hoc" : "bao-luu"} />
                {hvE.status === "bao-luu" ? (
                  <button className="btn sm">Học tiếp</button>
                ) : (
                  <ConfirmButton message="Bảo lưu khoá cho học viên này? Học viên tạm không vào danh sách điểm danh, số buổi còn lại được giữ." className="btn sm">
                    Bảo lưu
                  </ConfirmButton>
                )}
              </form>
            )}
            {(hvE.status === "dang-hoc" || hvE.status === "bao-luu") && (
              <form action={unenroll}>
                <input type="hidden" name="id" value={hvE.id} />
                <input type="hidden" name="back" value={here} />
                <ConfirmButton message="Cho học viên này nghỉ khoá? Các buổi sau không tính cho học viên nữa." className="btn sm ghost text-bad">
                  Cho nghỉ khoá
                </ConfirmButton>
              </form>
            )}
            </span>
          </div>
        </Popup>
      )}

      {/* ---------------- Popup: thông tin lớp ---------------- */}
      {sp.info && canEdit && (
        <Popup closeHref={here} title="Thông tin khoá học" width={640}>
          <form action={updateClass} className="grid gap-3 md:grid-cols-2">
            <input type="hidden" name="id" value={cls.id} />
            <input type="hidden" name="back" value={here} />
            <div className="field md:col-span-2">
              <label htmlFor="e_title">Tên lớp</label>
              <input id="e_title" name="title" required className="input" defaultValue={cls.title} />
            </div>
            <div className="field">
              <label htmlFor="e_status">Trạng thái</label>
              <select id="e_status" name="status" className="input" defaultValue={cls.status === "sap-dien-ra" ? "dang-dien-ra" : cls.status}>
                {CLASS_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="e_venue">Sân</label>
              <select id="e_venue" name="venue_id" className="input" defaultValue={cls.venue_id ?? ""}>
                <option value="">Chưa chọn</option>
                {venues.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="e_coach">Coach dạy chính</label>
              <select id="e_coach" name="main_coach_id" className="input" defaultValue={cls.main_coach_id ?? ""}>
                <option value="">Chưa phân công</option>
                {withRole(people, "coach", "chu").map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="e_tg">Trợ giảng</label>
              <select id="e_tg" name="assistant_id" className="input" defaultValue={cls.assistant_id ?? ""}>
                <option value="">Không có</option>
                {withRole(people, "tro-giang").map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
            {plans && (
              <div className="field md:col-span-2">
                <label htmlFor="e_plan">Giáo án</label>
                <input type="hidden" name="plan_was" value={planValue} />
                <PlanPicker
                  id="e_plan"
                  name="plan"
                  defaultValue={planValue}
                  groups={classPlanOptions(plans)}
                  need={{ course: cls.course_id, minutes: cls.minutes_per_session ?? null, sessions: live.length }}
                  needLabel={[course?.title, cls.minutes_per_session ? durationLabel(cls.minutes_per_session) : null, `${live.length} buổi`].filter(Boolean).join(" · ")}
                  createHref={`${Z}/giao-an`}
                  hint="Chỉ hiện giáo án đúng khoá học, thời lượng và số buổi của khoá (giáo án riêng: của coach chính). Đổi giáo án thì nội dung các buổi chưa dạy đổi theo; Giáo án cá nhân hoá bỏ nội dung soạn sẵn."
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="e_price">Học phí (đ)</label>
              <input id="e_price" name="price" inputMode="numeric" className="input" defaultValue={cls.price ?? ""} />
            </div>
            <div className="field">
              <label htmlFor="e_sched">Lịch (hiện cho học viên)</label>
              <input id="e_sched" name="schedule_text" className="input" defaultValue={cls.schedule_text ?? ""} placeholder="Ví dụ T3, T5 18:00" />
            </div>
            <label className="flex items-start gap-2 text-[13px] font-semibold md:col-span-2">
              <input type="hidden" name="recruiting_flag" value="1" />
              <input type="checkbox" name="is_recruiting" defaultChecked={cls.is_recruiting} className="mt-0.5 size-4 accent-[var(--color-navy)]" />
              <span>
                Đang tuyển sinh
                <span className="block font-normal text-faint">Hiện lớp ở trang Tuyển sinh của Academy (cần trạng thái Sắp / Đang diễn ra) để học viên đăng ký.</span>
              </span>
            </label>
            <p className="text-xs text-faint md:col-span-2">Đổi coach dạy chính chỉ áp cho buổi chưa diễn ra. Dạy thay một buổi: đổi ở cột “Coach phụ trách” của buổi đó.</p>
            <div className="flex justify-end md:col-span-2">
              <button className="btn primary">Lưu</button>
            </div>
          </form>
        </Popup>
      )}

      {/* ---------------- Popup: thêm buổi ---------------- */}
      {sp.buoi && canEdit && (
        <Popup closeHref={here} title="Thêm buổi" sub="Buổi mới được xếp đúng thứ tự theo ngày." width={560}>
          <ActionForm action={addSession} resetOnOk className="grid grid-cols-2 gap-3">
            <input type="hidden" name="class_id" value={cls.id} />
            <input type="hidden" name="venue_id" value={cls.venue_id ?? ""} />
            <div className="field">
              <label htmlFor="s_date">Ngày</label>
              <input id="s_date" name="date" type="date" required className="input" defaultValue={today} />
            </div>
            <div className="field">
              <label htmlFor="s_time">Giờ</label>
              <input id="s_time" name="time" type="time" required className="input" defaultValue={live.length ? vnTime(live[live.length - 1].starts_at) : "18:00"} />
            </div>
            <div className="field">
              <label htmlFor="s_min">Thời lượng (phút)</label>
              <input id="s_min" name="minutes" inputMode="numeric" className="input" defaultValue={cls.minutes_per_session ?? course?.minutes_per_session ?? 90} />
            </div>
            <div className="field">
              <label htmlFor="s_topic">Nội dung</label>
              <input id="s_topic" name="topic" className="input" />
            </div>
            <div className="col-span-2 flex justify-end">
              <Submit className="btn primary">Thêm buổi</Submit>
            </div>
          </ActionForm>
        </Popup>
      )}
    </>
  );
}
