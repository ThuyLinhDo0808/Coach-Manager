"use client";

import Link from "next/link";
import { useState } from "react";
import { deletePlan, savePlan } from "@/app/quan-ly/cai-dat/actions";
import { SaveAct, SaveError, useSave } from "@/components/form-kit";
import { moveItem, RowTools } from "@/components/ui-kit";
import {
  fitLessons,
  PLAN_AUDIENCES,
  PLAN_MINUTES,
  PLAN_SESSIONS,
  type Lesson,
} from "@/lib/course-plans";

/** Các buổi tên "Buổi 3" tự đánh số lại theo vị trí sau khi thêm / xoá / đổi chỗ; tên tự đặt thì giữ nguyên. */
const renumber = (list: Lesson[]) =>
  list.map((s, i) =>
    /^(Buổi \d+)?$/.test(s.title.trim()) ? { ...s, title: `Buổi ${i + 1}` } : s,
  );

/**
 * Giáo án của một khoá (03/12/2026): trong thẻ chọn số buổi (10 / 20 / 30), thời lượng (120 phút là gốc, 60 / 90 phút ít nội dung hơn)
 * và đối tượng (mẫu: chưa chơi thể thao); mỗi tổ hợp là một giáo án riêng. Tổ hợp chưa có thì hiện sẵn đủ số buổi trống để nhập.
 */
export function CurriculumEditor({
  courseId,
  courseTitle,
  sessions,
  minutes,
  audience,
  plan,
  copy,
  base,
  has,
}: {
  courseId: string;
  courseTitle: string;
  sessions: number;
  minutes: number;
  audience: string;
  /** Giáo án đã lưu của tổ hợp đang chọn (null = chưa có). */
  plan: { id: string; lessons: Lesson[]; note: string | null } | null;
  /** Giáo án 120 phút cùng số buổi & đối tượng — để chép khi làm bản 60 / 90 phút. */
  copy: { label: string; lessons: Lesson[] } | null;
  /** Đường dẫn trang giáo án của khoá (có ?id=…), thêm s / m / a khi đổi lựa chọn. */
  base: string;
  /** Tổ hợp nào đã có giáo án: "s|m|a". */
  has: string[];
}) {
  const [list, setList] = useState<Lesson[]>(
    plan
      ? plan.lessons.map((s) => ({
          title: s.title ?? "",
          content: s.content ?? "",
        }))
      : fitLessons([], sessions),
  );
  const [note, setNote] = useState(plan?.note ?? "");
  const save = useSave(savePlan, {
    course_id: courseId,
    sessions,
    minutes,
    audience,
    lessons: list,
    note,
  });
  const setLesson = (i: number, p: Partial<Lesson>) =>
    setList(list.map((s, j) => (j === i ? { ...s, ...p } : s)));
  const hrefOf = (p: { s?: number; m?: number; a?: string }) => `${base}&s=${p.s ?? sessions}&m=${p.m ?? minutes}&a=${p.a ?? audience}`;
  const dot = (s: number, m: number, a: string) =>
    has.includes(`${s}|${m}|${a}`) ? " •" : "";

  return (
    <div className="min-w-0">
      <form onSubmit={save.onSubmit} noValidate className="card min-w-0">
        <h2 className="h2">
          <span className="min-w-0 truncate">
            Giáo án · {courseTitle}{" "}
            <span className="font-normal text-faint">({sessions} buổi)</span>
          </span>
          <span className="flex flex-none items-center gap-2">
            <SaveAct save={save} />
          </span>
        </h2>

        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="seg" role="tablist" aria-label="Số buổi">
            {PLAN_SESSIONS.map((s) => (
              <Link
                key={s}
                href={hrefOf({ s })}
                scroll={false}
                className={s === sessions ? "on" : ""}
                aria-selected={s === sessions}
              >
                {s} buổi{dot(s, minutes, audience)}
              </Link>
            ))}
          </div>
          <div className="seg" role="tablist" aria-label="Thời lượng mỗi buổi">
            {PLAN_MINUTES.map((m) => (
              <Link
                key={m}
                href={hrefOf({ m })}
                scroll={false}
                className={m === minutes ? "on" : ""}
                aria-selected={m === minutes}
              >
                {m} phút{dot(sessions, m, audience)}
              </Link>
            ))}
          </div>
          <div className="seg" role="tablist" aria-label="Đối tượng">
            {PLAN_AUDIENCES.map((a) => (
              <Link
                key={a.value}
                href={hrefOf({ a: a.value })}
                scroll={false}
                className={a.value === audience ? "on" : ""}
                aria-selected={a.value === audience}
              >
                {a.label}
                {dot(sessions, minutes, a.value)}
              </Link>
            ))}
          </div>
        </div>
        <p className="mb-2 text-[13px] text-faint">
          {minutes === 120
            ? "Giáo án gốc 120 phút."
            : `Học ${minutes} phút: nội dung ít hơn bản 120 phút vì không đủ thời lượng.`}{" "}
          {audience === "moi"
            ? "Giáo án mẫu cho học viên chưa chơi thể thao, chưa chơi pickleball."
            : "Giáo án điều chỉnh cho nhóm học viên này."}
          {!plan && " Chưa có giáo án cho lựa chọn này — nhập rồi bấm Lưu."}
        </p>
        {!plan && copy && (
          <button
            type="button"
            className="btn sm mb-2"
            onClick={() => setList(fitLessons(copy.lessons, sessions))}
          >
            Chép nội dung từ {copy.label} để rút gọn
          </button>
        )}

        <SaveError save={save} />
        {list.map((s, i) => (
          <div key={i} className="divide-row flex items-start gap-1 py-2.5">
            <div className="grid min-w-0 flex-1 gap-2 md:grid-cols-[92px_minmax(0,1fr)]">
              <input
                className="input font-bold"
                style={{ height: 40, paddingInline: 10 }}
                value={s.title}
                maxLength={60}
                aria-label={`Tên buổi ${i + 1}`}
                onChange={(e) => setLesson(i, { title: e.target.value })}
              />
              <input
                className="input"
                style={{ height: 40 }}
                value={s.content}
                maxLength={500}
                placeholder="Nội dung buổi học"
                aria-label={`Nội dung buổi ${i + 1}`}
                onChange={(e) => setLesson(i, { content: e.target.value })}
              />
            </div>
            <RowTools
              index={i}
              count={list.length}
              onMove={(a, d) => setList(renumber(moveItem(list, a, d)))}
              onRemove={() => setList(renumber(list.filter((_, j) => j !== i)))}
            />
          </div>
        ))}
        {list.length < 60 && (
          <button
            type="button"
            className="divide-row block w-full py-2.5 text-left text-[13px] font-semibold"
            onClick={() =>
              setList([
                ...list,
                { title: `Buổi ${list.length + 1}`, content: "" },
              ])
            }
          >
            + Thêm buổi
          </button>
        )}
        <input
          className="input mt-2"
          maxLength={200}
          placeholder="Ghi chú cho coach (không bắt buộc)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-label="Ghi chú giáo án"
        />
      </form>
      {plan && (
        <form action={deletePlan} className="mt-2 flex justify-end">
          <input type="hidden" name="id" value={plan.id} />
          <button
            className="btn sm ghost text-bad"
            onClick={(e) => {
              if (
                !window.confirm(
                  `Xoá giáo án ${sessions} buổi · ${minutes} phút của ${courseTitle}?`,
                )
              )
                e.preventDefault();
            }}
          >
            Xoá giáo án này
          </button>
        </form>
      )}
    </div>
  );
}
