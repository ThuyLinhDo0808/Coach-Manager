"use client";

import { useState } from "react";
import { savePlan } from "@/app/quan-ly/cai-dat/actions";
import { SaveAct, SaveError, useSave } from "@/components/form-kit";
import { moveItem, RowTools } from "@/components/ui-kit";

type Lesson = { title: string; content: string };
/** Các buổi tên "Buổi 3" tự đánh số lại theo vị trí sau khi thêm / xoá / đổi chỗ; tên tự đặt thì giữ nguyên. */
const renumber = (list: Lesson[]) => list.map((s, i) => (/^(Buổi \d+)?$/.test(s.title.trim()) ? { ...s, title: `Buổi ${i + 1}` } : s));

/** Một giáo án (số buổi × thời lượng × đối tượng) của khoá học: mỗi buổi một dòng (tên buổi + nội dung), đổi chỗ / xoá / thêm buổi. */
export function CurriculumEditor({ id, title, curriculum, note: note0 }: { id: string; title: string; curriculum: Lesson[]; note?: string | null }) {
  const [list, setList] = useState<Lesson[]>(curriculum.map((s) => ({ title: s.title ?? "", content: s.content ?? "" })));
  const [note, setNote] = useState(note0 ?? "");
  const save = useSave(savePlan, { id, lessons: list, note });
  const setLesson = (i: number, p: Partial<Lesson>) => setList(list.map((s, j) => (j === i ? { ...s, ...p } : s)));
  return (
    <form onSubmit={save.onSubmit} noValidate className="card min-w-0">
      <h2 className="h2">
        <span className="min-w-0 truncate">
          {title} <span className="font-normal text-faint">({list.length} buổi)</span>
        </span>
        <span className="flex flex-none items-center gap-2">
          <SaveAct save={save} />
        </span>
      </h2>
      <SaveError save={save} />
      <input
        className="input mb-1"
        maxLength={200}
        placeholder="Ghi chú cho coach (ví dụ: rút gọn từ giáo án 120 phút, bỏ phần drill)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        aria-label="Ghi chú giáo án"
      />
      {list.length === 0 && <div className="pb-2 text-[13px] text-faint">Chưa có buổi nào trong giáo án.</div>}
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
      <div className="soft mt-1.5 text-[13px] text-muted">Lớp mới mở lấy nội dung từng buổi theo giáo án cùng số buổi và thời lượng. Sửa giáo án không đổi các lớp đã mở trước đó.</div>
    </form>
  );
}
