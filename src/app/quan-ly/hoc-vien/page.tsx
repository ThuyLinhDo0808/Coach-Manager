import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHead } from "@/components/admin-shell";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import { createStudent, deleteStudent } from "@/app/quan-ly/_actions/teaching";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { requirePerm } from "@/lib/auth";
import { GENDERS, genderLabel } from "@/lib/labels";
import { serverClient } from "@/lib/supabase/server";
import { attendanceOf, LEVELS, levelText, STUDENT_STATUSES, type StudentStatus } from "@/lib/teaching";
import { CloserSelect } from "@/components/closer-select";
import { peopleOf, teachingFor } from "@/lib/teaching-data";
import type { Member } from "@/lib/types";
import { dmy, vnDate } from "@/lib/time";

export const metadata = { title: "Học viên" };

export default async function HocVienPage({ searchParams }: { searchParams: Promise<{ tt?: string; them?: string; q?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("hoc-vien");
  const Z = session.base;
  const t = await teachingFor(session);
  const [students, enrollments, classes, attendance, members] = await Promise.all([t.students(), t.enrollments(), t.classes(), t.attendanceAll(), t.members()]);
  const canEdit = session.perms.includes("hoc-vien-sua");
  const sessions = await t.sessionsOfClasses(classes.map((c) => c.id));
  const tab = (STUDENT_STATUSES.some((s) => s.value === sp.tt) ? sp.tt : "dang-hoc") as StudentStatus;
  const q = (sp.q ?? "").trim().toLowerCase();
  const list = students.filter((s) => s.status === tab && (!q || s.full_name.toLowerCase().includes(q) || (s.phone ?? "").includes(q)));
  const people = peopleOf(members);
  // Khu vực: của học viên; chưa có thì lấy từ nhu cầu ban đầu (chỉ người xem được Tuyển sinh).
  const leadIds = list.map((s) => s.lead_id).filter((x): x is string => Boolean(x) && session.perms.includes("tuyen-sinh"));
  const leadArea = new Map<string, string>();
  if (leadIds.length) {
    const { data } = await (await serverClient()).from("leads").select("id, area").in("id", leadIds);
    for (const l of (data ?? []) as { id: string; area: string | null }[]) if (l.area) leadArea.set(l.id, l.area);
  }

  const classOfSession = new Map(sessions.map((s) => [s.id, s.class_id]));
  const rows = list.map((st) => {
    const mine = enrollments.filter((e) => e.student_id === st.id);
    const current = mine.find((e) => e.status === "dang-hoc");
    const att = attendance.filter((a) => a.student_id === st.id);
    const attended = att.filter((a) => a.status === "co-mat");
    // buổi đã dùng = có mặt + vắng (như sessionsLeft)
    const usedNow = current ? attendanceOf(current, att, (sid) => classOfSession.get(sid)).filter((a) => a.status === "co-mat" || a.status === "vang").length : null;
    const lastId = attended.map((a) => sessions.find((s) => s.id === a.session_id)?.starts_at).filter(Boolean).sort().pop();
    const latest = current ?? [...mine].sort((a, b) => ((a.created_at ?? "") < (b.created_at ?? "") ? 1 : -1))[0];
    const cls = classes.find((c) => c.id === current?.class_id);
    const left = current?.sessions_total != null && usedNow != null ? current.sessions_total - usedNow : null;
    return {
      st,
      className: cls?.title ?? (mine.length ? "—" : "Chưa vào lớp"),
      coach: people.find((p) => p.id === cls?.main_coach_id)?.name ?? null,
      progress: current ? (current.sessions_total != null ? `${usedNow}/${current.sessions_total}` : `${usedNow} buổi`) : `${attended.length} buổi`,
      left,
      last: lastId ? dmy(vnDate(lastId)) : "—",
      born: st.birth_year ?? (st.birth_date ? Number(st.birth_date.slice(0, 4)) : null),
      area: st.area ?? (st.lead_id ? (leadArea.get(st.lead_id) ?? null) : null),
      level: levelText(latest?.level_start, latest?.level_end),
      gain: latest?.level_start != null && latest?.level_end != null ? Number(latest.level_end) - Number(latest.level_start) : null,
    };
  });

  return (
    <>
      <PageHead icon="users" color="violet" title="Học viên" sub={`${students.filter((s) => s.status === "dang-hoc").length} đang học · ${students.length} tất cả`}>
        {canEdit && (
          <Link href={`${Z}/hoc-vien?them=1`} className="btn primary">
            <Icon name="plus" /> Thêm học viên
          </Link>
        )}
      </PageHead>

      {sp.them && canEdit && (
        <ActionForm action={createStudent} className="card mb-4 grid gap-3.5">
          <h2 className="h2 mb-0">Thêm học viên</h2>
          <div className="grid gap-3.5 md:grid-cols-3">
            <div className="field"><label htmlFor="n_name">Họ tên *</label><input id="n_name" name="full_name" required className="input" /></div>
            <div className="field"><label htmlFor="n_phone">Số điện thoại</label><input id="n_phone" name="phone" type="tel" className="input" /></div>
            <div className="field"><label htmlFor="n_birth">Ngày sinh</label><input id="n_birth" name="birth_date" type="date" className="input" /></div>
            <div className="field">
              <label htmlFor="n_gender">Giới tính</label>
              <select id="n_gender" name="gender" className="input" defaultValue="">
                <option value="">Chưa rõ</option>
                {GENDERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="field"><label htmlFor="n_area">Khu vực sinh sống</label><input id="n_area" name="area" className="input" maxLength={80} placeholder="Ví dụ Cầu Giấy, Hà Nội" /></div>
            <div className="field"><label htmlFor="n_dupr_id">DUPR ID (nếu có)</label><input id="n_dupr_id" name="dupr_id" className="input" autoCapitalize="characters" autoComplete="off" maxLength={14} placeholder="Ví dụ YN9N0G" /></div>
            <div className="field">
              <label htmlFor="n_level">Trình độ đầu vào</label>
              <select id="n_level" name="level_start" className="input" defaultValue="">
                <option value="">Chưa chấm</option>
                {LEVELS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="n_class">Vào lớp</label>
              <select id="n_class" name="class_id" className="input" defaultValue="">
                <option value="">Chưa xếp lớp</option>
                {classes.filter((c) => c.status === "dang-dien-ra" || c.status === "sap-dien-ra").map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="n_closer">Người chốt (khi vào lớp)</label>
              <CloserSelect members={members.map((m) => ({ ...m, role: m.role as Member["role"], roles: m.roles ?? undefined }))} defaultValue={session.userId} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Link href={`${Z}/hoc-vien`} className="btn ghost">Huỷ</Link>
            <Submit>Lưu học viên</Submit>
          </div>
        </ActionForm>
      )}

      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="seg">
          {STUDENT_STATUSES.map((s) => (
            <Link key={s.value} href={`${Z}/hoc-vien?tt=${s.value}`} className={tab === s.value ? "on" : ""}>
              {s.label} {students.filter((x) => x.status === s.value).length}
            </Link>
          ))}
        </div>
        <form className="w-full md:w-[260px]">
          <input type="hidden" name="tt" value={tab} />
          <input name="q" className="input" style={{ height: 40 }} placeholder="Tìm tên hoặc số điện thoại" defaultValue={sp.q ?? ""} aria-label="Tìm học viên" />
        </form>
      </div>

      {rows.length === 0 ? (
        <div className="card text-muted">Chưa có học viên nào ở mục này. Học viên được tạo khi bạn chốt một nhu cầu, hoặc thêm tay.</div>
      ) : (
        <div className="card">
          <div className="hide-m overflow-x-auto">
          <table className="tbl [&_td]:whitespace-nowrap">
            <thead>
              <tr>
                <th>Học viên</th>
                <th>Năm sinh</th>
                <th>Giới tính</th>
                <th>SĐT</th>
                <th>Khu vực</th>
                <th>Lớp đang học</th>
                <th>Coach phụ trách</th>
                <th className="text-right!">Đã học</th>
                <th>Trình độ</th>
                <th>Học gần nhất</th>
                {canEdit && <th className="sticky right-0 shadow-[-1px_0_0_var(--color-line)]" />}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.st.id}>
                  <td>
                    <Link href={`${Z}/hoc-vien/${r.st.id}`} className="flex items-center gap-2.5">
                      <Avatar name={r.st.full_name} size={32} soft />
                      <b className="whitespace-nowrap">{r.st.full_name}</b>
                    </Link>
                  </td>
                  <td className="num text-muted">{r.born ?? "—"}</td>
                  <td className="text-muted">{r.st.gender ? genderLabel(r.st.gender) : "—"}</td>
                  <td className="num text-muted">{r.st.phone ?? "—"}</td>
                  <td className="text-muted">{r.area ?? "—"}</td>
                  <td className="text-muted">{r.className}</td>
                  <td className="text-muted">{r.coach ?? "—"}</td>
                  <td className="num text-right font-semibold" style={r.left != null && r.left <= 2 ? { color: "var(--color-warn)" } : undefined}>
                    {r.progress}
                  </td>
                  <td className="num">
                    {r.level ?? <span className="text-faint">—</span>}
                    {r.gain != null && r.gain !== 0 && <span className={`pill ${r.gain > 0 ? "good" : "n"} ml-1.5`}>{r.gain > 0 ? "+" : ""}{r.gain.toFixed(1)}</span>}
                  </td>
                  <td className="num text-muted">{r.last}</td>
                  {canEdit && (
                    <td className="sticky right-0 bg-card shadow-[-1px_0_0_var(--color-line)]">
                      <div className="flex justify-end gap-1.5">
                        <Link href={`${Z}/hoc-vien/${r.st.id}?sua=1#sua`} className="btn sm">
                          Sửa
                        </Link>
                        <form action={deleteStudent}>
                          <input type="hidden" name="id" value={r.st.id} />
                          <ConfirmSubmit message={`Xoá học viên ${r.st.full_name}? Gói học, điểm danh, nhận xét của học viên này bị xoá, không khôi phục được (tiền đã thu vẫn giữ trong Sổ thu chi).`}>
                            Xoá
                          </ConfirmSubmit>
                        </form>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <div className="only-m">
            {rows.map((r, i) => (
              <Link key={r.st.id} href={`${Z}/hoc-vien/${r.st.id}`} className={`flex items-center gap-2.5 py-[11px] ${i ? "divide-row" : ""}`}>
                <Avatar name={r.st.full_name} soft />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <b className="truncate">{r.st.full_name}</b>
                    <span className={`pill ${r.left != null && r.left <= 2 ? "warn" : "n"}`}>Đã học {r.progress}</span>
                  </div>
                  <div className="truncate text-[13px] text-faint">{[r.born, r.st.gender ? genderLabel(r.st.gender) : null, r.area, r.className, r.coach ? `Coach ${r.coach}` : null, r.level ? `Trình độ ${r.level}` : null].filter(Boolean).join(" · ")}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
