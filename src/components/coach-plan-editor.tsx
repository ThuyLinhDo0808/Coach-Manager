"use client";

import { useActionState, useState } from "react";
import { saveCoachPlan } from "@/app/quan-ly/_actions/coach-plans";
import { moveItem, RowTools } from "@/components/ui-kit";
import { fitLessons, PLAN_AUDIENCES, PLAN_MINUTES, type Lesson } from "@/lib/course-plans";

const renumber = (list: Lesson[]) => list.map((s, i) => (/^(Buổi \d+)?$/.test(s.title.trim()) ? { ...s, title: `Buổi ${i + 1}` } : s));

type Draft = { id?: string; title: string; course_id: string | null; minutes: number; audience: string; note: string | null; lessons: Lesson[] };

/**
 * Giáo án riêng của coach (04/12, chủ sản phẩm): coach tự viết trong khu Coach — tên, khoá áp dụng, thời lượng, đối tượng,
 * nội dung từng buổi. Chỉ coach sửa; Quản lý đào tạo xem được (không sửa) và chọn giáo án này cho khoá do coach phụ trách.
 */
export function CoachPlanEditor({ plan, courses, usedIn, saved }: { plan: Draft | null; courses: { id: string; title: string }[]; usedIn: string[]; saved?: boolean }) {
  const [state, action, pending] = useActionState(saveCoachPlan, null);
  const [title, setTitle] = useState(plan?.title ?? "");
  const [course, setCourse] = useState(plan?.course_id ?? "");
  const [minutes, setMinutes] = useState(plan?.minutes ?? 90);
  const [audience, setAudience] = useState(plan?.audience ?? "moi");
  const [note, setNote] = useState(plan?.note ?? "");
  const [list, setList] = useState<Lesson[]>(plan?.lessons.length ? plan.lessons : fitLessons([], 10));
  const setLesson = (i: number, p: Partial<Lesson>) => setList(list.map((s, j) => (j === i ? { ...s, ...p } : s)));

  return (
    <form className="card min-w-0" action={action}>
      {plan?.id && <input type="hidden" name="id" value={plan.id} />}
      <input type="hidden" name="minutes" value={minutes} />
      <input type="hidden" name="lessons_json" value={JSON.stringify(list)} />
      <h2 className="h2">
        <span className="min-w-0 truncate">{plan?.id ? plan.title : "Giáo án mới"} <span className="font-normal text-faint">({list.length} buổi)</span></span>
        <button className="btn primary sm flex-none" disabled={pending}>{pending ? "Đang lưu…" : "Lưu"}</button>
      </h2>
      {state?.message && <div className="err mb-3">{state.message}</div>}
      {saved && !state && <div className="mb-3 text-[13px] font-semibold text-good" role="status">Đã lưu giáo án.</div>}
      {usedIn.length > 0 && <p className="mb-3 text-[13px] text-faint">Đang dùng cho: <b className="font-semibold text-ink">{usedIn.join(", ")}</b></p>}

      <div className="grid gap-3 md:grid-cols-2">
        <div className="field">
          <label htmlFor="cp_title">Tên giáo án</label>
          <input id="cp_title" name="title" required minLength={2} className="input" value={title} maxLength={80} placeholder="Ví dụ: Lộ trình phản xạ nhanh" onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="cp_course">Khoá học áp dụng</label>
          <select id="cp_course" name="course_id" className="input" value={course} onChange={(e) => setCourse(e.target.value)}>
            <option value="">Không gắn khoá học</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          </select>
        </div>
        <div className="field">
          <span className="text-[13px] font-medium text-muted">Thời lượng mỗi buổi</span>
          <div className="seg" role="group" aria-label="Thời lượng mỗi buổi">
            {PLAN_MINUTES.map((m) => (
              <button key={m} type="button" className={m === minutes ? "on" : ""} aria-pressed={m === minutes} onClick={() => setMinutes(m)}>{m} phút</button>
            ))}
          </div>
        </div>
        <div className="field">
          <label htmlFor="cp_aud">Đối tượng</label>
          <select id="cp_aud" name="audience" className="input" value={audience} onChange={(e) => setAudience(e.target.value)}>
            {PLAN_AUDIENCES.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </select>
        </div>
      </div>

      <h3 className="mb-1 mt-5 font-semibold">Nội dung từng buổi</h3>
      {list.map((s, i) => (
        <div key={i} className="divide-row flex items-start gap-1 py-2.5">
          <div className="grid min-w-0 flex-1 gap-2 md:grid-cols-[92px_minmax(0,1fr)]">
            <input className="input font-bold" style={{ height: 40, paddingInline: 10 }} value={s.title} maxLength={60} aria-label={`Tên buổi ${i + 1}`} onChange={(e) => setLesson(i, { title: e.target.value })} />
            <input className="input" style={{ height: 40 }} value={s.content} maxLength={500} placeholder="Nội dung buổi học" aria-label={`Nội dung buổi ${i + 1}`} onChange={(e) => setLesson(i, { content: e.target.value })} />
          </div>
          <RowTools index={i} count={list.length} onMove={(a, d) => setList(renumber(moveItem(list, a, d)))} onRemove={() => setList(renumber(list.filter((_, j) => j !== i)))} />
        </div>
      ))}
      {list.length < 60 && (
        <button type="button" className="divide-row block w-full py-2.5 text-left text-[13px] font-semibold" onClick={() => setList([...list, { title: `Buổi ${list.length + 1}`, content: "" }])}>
          + Thêm buổi
        </button>
      )}
      <input name="note" className="input mt-2" maxLength={300} placeholder="Ghi chú (không bắt buộc)" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Ghi chú giáo án" />
      <p className="mt-3 text-[12.5px] text-faint">Chỉ bạn sửa được. Quản lý đào tạo xem để nắm thông tin và chọn giáo án cho khoá. Khi bạn rời trung tâm, giáo án đi theo bạn.</p>
    </form>
  );
}
