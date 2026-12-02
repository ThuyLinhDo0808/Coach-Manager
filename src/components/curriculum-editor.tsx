"use client";

import { useState } from "react";
import { saveCurriculum } from "@/app/quan-ly/cai-dat/actions";
import { SaveAct, SaveError, useSave } from "@/components/form-kit";
import { moveItem, RowTools } from "@/components/ui-kit";

type Lesson = { title: string; content: string };
/** Các buổi tên "Buổi 3" tự đánh số lại theo vị trí sau khi thêm / xoá / đổi chỗ; tên tự đặt thì giữ nguyên. */
const renumber = (list: Lesson[]) => list.map((s, i) => (/^(Buổi \d+)?$/.test(s.title.trim()) ? { ...s, title: `Buổi ${i + 1}` } : s));

/** Giáo án của một khoá học: mỗi buổi một dòng (tên buổi + nội dung), đổi chỗ / xoá / thêm buổi. */
export function CurriculumEditor({ id, title, curriculum }: { id: string; title: string; curriculum: Lesson[] }) {
  const [list, setList] = useState<Lesson[]>(curriculum.map((s) => ({ title: s.title ?? "", content: s.content ?? "" })));
  const save = useSave(saveCurriculum, { id, curriculum: list });
  const setLesson = (i: number, p: Partial<Lesson>) => setList(list.map((s, j) => (j === i ? { ...s, ...p } : s)));
  return (
    <form onSubmit={save.onSubmit} noValidate className="card min-w-0">
      <h2 className="h2">
        <span className="min-w-0 truncate">
          Giáo án · {title} <span className="font-normal text-faint">({list.length} buổi)</span>
        </span>
        <span className="flex flex-none items-center gap-2">
          <SaveAct save={save} />
        </span>
      </h2>
      <SaveError save={save} />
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
      <div className="soft mt-1.5 text-[13px] text-muted">Lớp mới mở theo khoá học này lấy nội dung từng buổi từ giáo án. Sửa giáo án không đổi các lớp đã mở trước đó.</div>
    </form>
  );
}
