import Link from "next/link";
import { NzLinkCard } from "@/components/nz-link-card";
import { MakeupCard } from "@/components/makeup-card";
import { RefundCard, type RefundQuote } from "@/components/refund-card";
import { getSettings } from "@/lib/settings";
import { notFound } from "next/navigation";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHead } from "@/components/admin-shell";
import { MaybeLink } from "@/components/maybe-link";
import { Icon } from "@/components/icon";
import { deleteStudent, graduate, setEnrollmentLevel, updateStudent } from "@/app/quan-ly/_actions/teaching";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { requirePerm } from "@/lib/auth";
import { GENDERS, genderLabel } from "@/lib/labels";
import { attendanceOf, LEVELS, levelText, sessionsLeft, skillProgress, STUDENT_STATUSES } from "@/lib/teaching";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import { addDays, dmy, nowMs, vnDate, vnIso, vnTime } from "@/lib/time";
import { SHOW_PERSONAL } from "@/lib/privacy";

export const metadata = { title: "Hồ sơ học viên" };

export default async function HoSoHocVienPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tot_nghiep?: string; chung_nhan?: string; sua?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const session = await requirePerm("hoc-vien");
  const Z = session.base;
  const t = await teachingFor(session);
  const st = await t.studentById(id);
  if (!st) notFound();
  const canEdit = session.perms.includes("hoc-vien-sua");
  const [enrollments, attendance, feedback, classes] = await Promise.all([t.enrollmentsOfStudent(id), t.attendanceOfStudent(id), t.feedbackOfStudent(id), t.classes()]);
  const sessions = await t.sessionsOfClasses(enrollments.map((e) => e.class_id));
  const sessionOf = (sid: string) => sessions.find((s) => s.id === sid);
  const classOf = (cid: string | null | undefined) => classes.find((c) => c.id === cid);
  const attended = attendance.filter((a) => a.status === "co-mat");
  const current = enrollments.find((e) => e.status === "dang-hoc");
  const left = current ? sessionsLeft(current.sessions_total, attendanceOf(current, attendance, (sid) => { const s = sessionOf(sid); return s?.status === "huy" ? null : s?.class_id; })) : null;
  const fbSorted = feedback
    .map((f) => ({ f, s: sessionOf(f.session_id) }))
    .filter((x) => x.s)
    .sort((a, b) => a.s!.starts_at.localeCompare(b.s!.starts_at));
  const progress = skillProgress(fbSorted.map((x) => x.f));
  const today = vnDate();
  const age = st.birth_date ? Math.floor((new Date(today).getTime() - new Date(st.birth_date).getTime()) / (365.25 * 86_400_000)) : st.birth_year ? Number(today.slice(0, 4)) - st.birth_year : null;
  // Trình độ coach chấm đầu / cuối khoá (khoá đang học, không có thì khoá gần nhất).
  const lvl = enrollments.find((e) => e.status === "dang-hoc") ?? [...enrollments].sort((a, b) => ((a.created_at ?? "") < (b.created_at ?? "") ? 1 : -1))[0];
  const lvlGain = lvl?.level_start != null && lvl?.level_end != null ? Number(lvl.level_end) - Number(lvl.level_start) : null;
  const gradTarget = enrollments.find((e) => e.id === sp.tot_nghiep && e.status === "dang-hoc");
  const cert = enrollments.find((e) => e.id === sp.chung_nhan && e.status === "tot-nghiep");
  // Học bù của gói đang học.
  const makeups = current ? await t.makeupsOfStudent(id) : [];
  const missed = current ? sessions.filter((x) => x.class_id === current.class_id && attendance.some((a) => a.session_id === x.id && a.status === "bao-nghi")) : [];
  const makeupSessions = await t.sessionsByIds([...new Set(makeups.flatMap((m) => [m.session_id, m.missed_session_id]).filter((x): x is string => Boolean(x)))]);
  const rules = getSettings(session.coach.settings).rules;
  let upcoming: { id: string; label: string }[] = [];
  let teachers: { id: string; label: string }[] = [];
  let venueOptions: { id: string; label: string }[] = [];
  if (current && canEdit) {
    const [soon, allEnrollments, members, venues] = await Promise.all([
      t.sessionsBetween(vnIso(today, "00:00"), vnIso(addDays(today, 45), "00:00")), t.enrollments(), t.members(), t.venues(),
    ]);
    const people = peopleOf(members);
    upcoming = soon
      .filter((x) => x.kind === "day" && x.status !== "huy" && x.class_id && x.class_id !== current.class_id && new Date(x.starts_at).getTime() > nowMs() && !makeups.some((m) => m.session_id === x.id))
      .map((x) => {
        const c = classOf(x.class_id);
        const n = allEnrollments.filter((e) => e.class_id === x.class_id && e.status === "dang-hoc").length;
        const who = people.find((p) => p.id === x.teacher_id)?.name;
        return { id: x.id, label: `${dmy(vnDate(x.starts_at))} ${vnTime(x.starts_at)} · ${c?.title ?? "Lớp"}${who ? ` · ${who}` : ""} · ${n}${c?.max_students ? `/${c.max_students}` : ""} học viên` };
      });
    teachers = withRole(people, "coach", "chu").map((p) => ({ id: p.id, label: p.name }));
    venueOptions = venues.map((v) => ({ id: v.id, label: v.name }));
  }
  const refund = current && canEdit ? (((await t.db.rpc("refund_quote", { p_enrollment: current.id })).data as RefundQuote[] | null)?.[0] ?? null) : null;
  const sub = [genderLabel(st.gender), st.area, !SHOW_PERSONAL ? null : st.birth_date ? `sinh ${dmy(st.birth_date, true)}${age != null ? ` (${age} tuổi)` : ""}` : age != null ? `${age} tuổi` : null, st.lead_id ? `từ form nhu cầu ${dmy(vnDate(st.created_at), true)}` : `thêm ngày ${dmy(vnDate(st.created_at), true)}`].filter(Boolean).join(" · ");

  return (
    <>
      <PageHead icon="users" color="violet" title={st.full_name} sub={sub}>
        {SHOW_PERSONAL && st.phone && (
          <a href={`https://zalo.me/${st.phone}`} target="_blank" rel="noopener noreferrer" className="btn sm glass">
            <Icon name="chat" size={16} /> Zalo
          </a>
        )}
        {current && canEdit && (
          <Link href={`${Z}/hoc-vien/${id}?tot_nghiep=${current.id}#tot-nghiep`} className="btn primary sm">Tốt nghiệp khoá</Link>
        )}
      </PageHead>

      <div className="kpis">
        <div className="card kpi"><div className="l">Buổi đã học</div><div className="v" style={{ fontSize: 24 }}>{attended.length}</div><div className="s">{enrollments.length} khoá</div></div>
        <div className="card kpi"><div className="l">Còn trong gói</div><div className="v" style={{ fontSize: 24 }}>{left ?? "—"}</div><div className="s">{current ? classOf(current.class_id)?.title : "không có lớp đang học"}</div></div>
        <div className="card kpi">
          <div className="l">Trình độ</div>
          <div className="v" style={{ fontSize: 24 }}>{levelText(lvl?.level_start, lvl?.level_end) ?? "—"}</div>
          <div className="s">{lvlGain != null ? `${lvlGain >= 0 ? "+" : ""}${lvlGain.toFixed(1)} sau khoá` : lvl ? "đầu khoá → cuối khoá, coach chấm" : "chưa vào khoá nào"}</div>
        </div>
        <div className="card kpi"><div className="l">Báo nghỉ / vắng</div><div className="v" style={{ fontSize: 24 }}>{attendance.filter((a) => a.status === "bao-nghi").length} / {attendance.filter((a) => a.status === "vang").length}</div><div className="s">buổi</div></div>
      </div>

      {cert && (
        <section id="chung-nhan" className="card mb-4 text-center text-white" style={{ background: "var(--grad-navy)", padding: 28 }}>
          <span className="pill lime">Chứng nhận hoàn thành</span>
          <div className="mt-3 text-[26px] leading-tight font-extrabold">{st.full_name}</div>
          <div className="mt-1 text-[#b9c5da]">đã hoàn thành <b className="text-white">{classOf(cert.class_id)?.title}</b> cùng {session.coach.display_name}</div>
          <div className="mt-3 flex flex-wrap justify-center gap-2 text-[13px]">
            {levelText(cert.level_start, cert.level_end) && <span className="pill" style={{ background: "rgba(255,255,255,.12)", color: "#fff" }}>Trình độ {levelText(cert.level_start, cert.level_end)}</span>}
            {cert.graduated_at && <span className="pill" style={{ background: "rgba(255,255,255,.12)", color: "#fff" }}>{dmy(vnDate(cert.graduated_at), true)}</span>}
          </div>
          {cert.final_note && <p className="mx-auto mt-3 max-w-md text-[#dbe3f1]">“{cert.final_note}”</p>}
          <div className="mt-3 text-xs text-[#b9c5da]">Chụp màn hình thẻ này để gửi học viên.</div>
        </section>
      )}

      {gradTarget && canEdit && (
        <ActionForm action={graduate} className="card mb-4 grid gap-3.5">
          <h2 className="h2 mb-0" id="tot-nghiep">Tốt nghiệp khoá · {classOf(gradTarget.class_id)?.title}</h2>
          <input type="hidden" name="enrollment_id" value={gradTarget.id} />
          <input type="hidden" name="student_id" value={id} />
          <div className="grid gap-3.5 md:grid-cols-[160px_1fr]">
            <div className="field">
              <label htmlFor="g_level">Trình độ cuối khoá</label>
              <select id="g_level" name="level_end" className="input" defaultValue={gradTarget.level_end != null ? String(Number(gradTarget.level_end)) : ""}>
                <option value="">Chưa chấm</option>
                {LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="g_video">Link video tổng kết</label><input id="g_video" name="final_video_url" className="input" placeholder="https://…" /></div>
          </div>
          <div className="field"><label htmlFor="g_note">Nhận xét tổng kết</label><textarea id="g_note" name="final_note" className="input" maxLength={1000} /></div>
          <div className="flex justify-end gap-2">
            <Link href={`${Z}/hoc-vien/${id}`} className="btn ghost">Huỷ</Link>
            <Submit>Xác nhận tốt nghiệp</Submit>
          </div>
        </ActionForm>
      )}

      {current && (
        <MakeupCard
          enrollmentId={current.id}
          classTitle={classOf(current.class_id)?.title ?? "Lớp"}
          makeups={makeups}
          sessions={makeupSessions}
          missed={missed}
          attendance={attendance}
          upcoming={upcoming}
          teachers={teachers}
          venues={venueOptions}
          maxMakeups={rules.makeup_max}
          makeupDays={rules.makeup_days}
          canEdit={canEdit}
          base={Z}
        />
      )}

      <div className="grid items-start gap-4 md:grid-cols-[1.3fr_1fr]">
        <section className="card">
          <h2 className="h2">Nhận xét theo buổi</h2>
          {fbSorted.length === 0 && <div className="text-muted">Chưa có nhận xét nào. Nhận xét được viết ở trang buổi học sau khi điểm danh.</div>}
          {[...fbSorted].reverse().map(({ f, s }) => (
            <Link key={f.session_id} href={`${Z}/lich-day/${f.session_id}?hv=${id}#nhan-xet`} className="divide-row block py-3 first:border-t-0">
              <div className="flex items-center justify-between gap-2">
                <b>{dmy(vnDate(s!.starts_at))} · {classOf(s!.class_id)?.title}{s!.seq ? ` · buổi ${s!.seq}` : ""}</b>
                <span className={`pill ${f.shared ? "good" : "n"}`}>{f.shared ? "Cho học viên xem" : "Chỉ coach"}</span>
              </div>
              {f.comment && <div className="mt-1 text-muted">{f.comment}</div>}
            </Link>
          ))}
        </section>

        <div className="grid gap-4">
          <section className="card">
            <h2 className="h2">Kỹ năng</h2>
            {progress.length === 0 && <div className="text-muted">Chưa chấm kỹ năng buổi nào.</div>}
            {progress.map((p) => {
              const lo = Math.min(p.first, p.last);
              const hi = Math.max(p.first, p.last);
              return (
                <div key={p.key} className="mb-2.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <b>{p.label}</b>
                    <span className="num text-faint">{p.first} → {p.last} / 5</span>
                  </div>
                  <div className="relative mt-[5px] h-2 rounded-full bg-page">
                    <div className="absolute inset-y-0 left-0 rounded-full bg-[#c7d2e6]" style={{ width: `${lo * 20}%` }} />
                    <div className="absolute inset-y-0 rounded-r-full" style={{ left: `${lo * 20}%`, width: `${(hi - lo) * 20}%`, background: p.last >= p.first ? "var(--color-navy)" : "var(--color-bad)" }} />
                  </div>
                </div>
              );
            })}
            {progress.length > 0 && <div className="text-xs text-faint">Xám: buổi đầu · navy: tăng thêm đến nay</div>}
          </section>

          <section className="card">
            <h2 className="h2">Khoá học</h2>
            {enrollments.length === 0 && <div className="text-muted">Chưa vào lớp nào.</div>}
            {enrollments.map((e, i) => {
              const ids = new Set(sessions.filter((s) => s.class_id === e.class_id).map((s) => s.id));
              const done = attendance.filter((a) => ids.has(a.session_id) && a.status === "co-mat").length;
              return (
                <div key={e.id} className={`py-[9px] ${i ? "divide-row" : ""}`}>
                <div className="flex items-center gap-2">
                  {/* Khu Coach chỉ đọc được lớp mình dạy: lớp khác của học viên hiện chữ, không có link (05/12/2026). */}
                  <MaybeLink href={classOf(e.class_id) ? `${Z}/khoa-hoc/${e.class_id}` : null} className="min-w-0 flex-1">
                    <b className="block truncate">{classOf(e.class_id)?.title ?? "Lớp do coach khác dạy"}</b>
                    <div className="text-[13px] text-faint">
                      {done}
                      {e.sessions_total ? `/${e.sessions_total}` : ""} buổi
                      {levelText(e.level_start, e.level_end) ? ` · trình độ ${levelText(e.level_start, e.level_end)}` : ""}
                    </div>
                  </MaybeLink>
                  {e.status === "tot-nghiep" ? (
                    <Link href={`${Z}/hoc-vien/${id}?chung_nhan=${e.id}#chung-nhan`} className="pill good">Tốt nghiệp</Link>
                  ) : (
                    <span className={`pill ${e.status === "dang-hoc" ? "warn" : "n"}`}>{e.status === "dang-hoc" ? "Đang học" : "Đã nghỉ"}</span>
                  )}
                </div>
                {classOf(e.class_id) && (
                <details className="mt-1.5">
                  <summary className="cursor-pointer text-[13px] font-semibold text-navy">Chấm trình độ đầu / cuối khoá</summary>
                  <ActionForm action={setEnrollmentLevel} className="mt-2 grid grid-cols-2 items-end gap-2">
                    <input type="hidden" name="enrollment_id" value={e.id} />
                    <div className="field">
                      <label htmlFor={`ls_${e.id}`}>Đầu khoá</label>
                      <select id={`ls_${e.id}`} name="level_start" className="input" defaultValue={e.level_start != null ? String(Number(e.level_start)) : ""}>
                        <option value="">Chưa chấm</option>
                        {LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
                    <div className="field">
                      <label htmlFor={`le_${e.id}`}>Cuối khoá</label>
                      <select id={`le_${e.id}`} name="level_end" className="input" defaultValue={e.level_end != null ? String(Number(e.level_end)) : ""}>
                        <option value="">Chưa chấm</option>
                        {LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
                    <Submit className="btn sm primary w-fit">Lưu trình độ</Submit>
                  </ActionForm>
                </details>
                )}
                </div>
              );
            })}
          </section>

          {current && refund && (
            <RefundCard enrollmentId={current.id} classTitle={classOf(current.class_id)?.title ?? "Lớp"} quote={refund} afterSessions={rules.refund_after_sessions} pct={rules.refund_pct} />
          )}

          <NzLinkCard studentId={st.id} linkedAt={st.nz_linked_at ?? null} canEdit={canEdit} />

          {canEdit && (
          <section className="card" id="sua">
            <details open={Boolean(sp.sua)}>
              <summary className="h2 mb-0 cursor-pointer">Thông tin học viên <span className="text-[13px] font-medium text-navy">Sửa</span></summary>
              <ActionForm action={updateStudent} className="mt-3 grid gap-3">
                <input type="hidden" name="id" value={id} />
                {/* DUPR đã bỏ khỏi giao diện (03/12/2026): giữ nguyên giá trị cũ khi lưu. */}
                <input type="hidden" name="dupr_id" value={st.dupr_id ?? ""} />
                <input type="hidden" name="dupr_id_old" value={st.dupr_id ?? ""} />
                <div className="field"><label htmlFor="e_name">Họ tên</label><input id="e_name" name="full_name" required className="input" defaultValue={st.full_name} /></div>
                <div className="grid grid-cols-2 gap-3">
                  {SHOW_PERSONAL ? <div className="field"><label htmlFor="e_phone">Số điện thoại</label><input id="e_phone" name="phone" type="tel" className="input" defaultValue={st.phone ?? ""} /></div> : <input type="hidden" name="phone" value={st.phone ?? ""} />}
                  <div className="field"><label htmlFor="e_area">Khu vực sinh sống</label><input id="e_area" name="area" className="input" maxLength={80} defaultValue={st.area ?? ""} placeholder="Ví dụ Cầu Giấy, Hà Nội" /></div>
                  {SHOW_PERSONAL ? <div className="field"><label htmlFor="e_birth">Ngày sinh</label><input id="e_birth" name="birth_date" type="date" className="input" defaultValue={st.birth_date ?? ""} /></div> : <input type="hidden" name="birth_date" value={st.birth_date ?? ""} />}
                  <div className="field">
                    <label htmlFor="e_gender">Giới tính</label>
                    <select id="e_gender" name="gender" className="input" defaultValue={st.gender ?? ""}>
                      <option value="">Chưa rõ</option>
                      {GENDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                  <div className="field">
                    <label htmlFor="e_status">Trạng thái</label>
                    <select id="e_status" name="status" className="input" defaultValue={st.status}>
                      {STUDENT_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </select>
                  </div>
                </div>
                <div className="field"><label htmlFor="e_note">Ghi chú</label><textarea id="e_note" name="note" className="input" maxLength={1000} defaultValue={st.note ?? ""} /></div>
                <Submit className="btn navy w-fit">Lưu</Submit>
              </ActionForm>
            </details>
            {st.lead_id && session.perms.includes("tuyen-sinh") && <Link href={`${Z}/nhu-cau?id=${st.lead_id}#chi-tiet`} className="mt-3 inline-block text-[13px] font-semibold text-navy">Xem nhu cầu ban đầu ›</Link>}
            <form action={deleteStudent} className="divide-row mt-3 pt-3">
              <input type="hidden" name="id" value={id} />
              <ConfirmSubmit message={`Xoá học viên ${st.full_name}? Gói học, điểm danh, nhận xét của học viên này bị xoá, không khôi phục được (tiền đã thu vẫn giữ trong Sổ thu chi).`}>
                Xoá học viên
              </ConfirmSubmit>
              <p className="sub mt-1.5">Học viên chỉ tạm nghỉ thì đổi trạng thái thành “Đã nghỉ” thay vì xoá.</p>
            </form>
          </section>
          )}
        </div>
      </div>
    </>
  );
}
