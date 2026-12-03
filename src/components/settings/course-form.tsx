"use client";

import { useState } from "react";
import { deleteCourse, saveCourse } from "@/app/quan-ly/cai-dat/actions";
import {
  ConfirmButton,
  SaveBar,
  SaveError,
  useSave,
} from "@/components/form-kit";
import { Field, LinesEditor, Switch } from "@/components/ui-kit";
import type { CourseAdmin } from "@/lib/settings-types";
import { slugify } from "@/lib/slug";
import { FORMATS } from "@/lib/teaching";

const COURSE_MINUTES = [60, 90, 120];

// Giáo án sửa ở Đào tạo › Giáo án; form gửi kèm các trường không hiện (giáo án, giá, cam kết…) để không mất dữ liệu.
const str = (n: number | null | undefined) => (n == null ? "" : String(n));

export function CourseForm({
  course,
  nextSort,
}: {
  course: CourseAdmin | null;
  nextSort: number;
}) {
  const [v, setV] = useState({
    id: course?.id ?? "",
    title: course?.title ?? "",
    kind: course?.kind ?? "co-ban",
    cover_url: course?.cover_url ?? "",
    summary: course?.summary ?? "",
    audience: course?.audience ?? "",
    goal: course?.goal ?? "",
    session_count: str(course?.session_count),
    minutes_per_session: str(course?.minutes_per_session),
    max_students: str(course?.max_students),
    schedule_text: course?.schedule_text ?? "",
    venue_id: course?.venue_id ?? "",
    price_full: str(course?.price_full),
    price_single: str(course?.price_single),
    price_note: course?.price_note ?? "",
    curriculum: (course?.curriculum ?? []).map((s) => ({
      title: s.title ?? "",
      content: s.content ?? "",
    })),
    commitments: [...(course?.commitments ?? [])],
    outcomes: [...(course?.outcomes ?? [])],
    durations: { ...(course?.durations ?? {}) } as Record<string, number[]>,
    skills: [...(course?.skills ?? [])],
    is_public: course?.is_public ?? false,
    sort: String(course?.sort ?? nextSort),
  });
  const save = useSave(saveCourse, v);
  type V = typeof v;
  const set = <K extends keyof V>(k: K, val: V[K]) =>
    setV((p) => ({ ...p, [k]: val }));
  type TextKey = { [K in keyof V]: V[K] extends string ? K : never }[keyof V];
  const txt = (k: TextKey) => ({
    value: v[k] as string,
    onChange: (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => set(k, e.target.value as V[typeof k]),
  });

  return (
    <div className="card min-w-0">
      <form onSubmit={save.onSubmit} noValidate>
        <h2 className="h2">
          <span className="min-w-0 truncate">{v.title || "Khoá học mới"}</span>
          <span className="flex flex-none items-center gap-2">
            <Switch
              checked={v.is_public}
              onChange={(b) => set("is_public", b)}
              label="Công khai"
            />
            <span className="text-[13px] font-medium">
              {v.is_public ? "Công khai" : "Nháp"}
            </span>
          </span>
        </h2>
        <p className="sub -mt-2 mb-3.5">
          Thông tin khoá học hiển thị trên trang chủ Academy.
        </p>
        <SaveError save={save} />
        <div className="grid gap-3.5">
          <Field
            label="Tên khoá học"
            error={save.err("title")}
            hint={`/khoa-hoc/${course?.slug ?? (slugify(v.title) || "…")}`}
          >
            <input
              className="input"
              maxLength={120}
              placeholder="Ví dụ: Cơ bản"
              {...txt("title")}
            />
          </Field>
          <Field label="Mô tả" error={save.err("summary")}>
            <textarea
              className="input"
              maxLength={300}
              style={{ minHeight: 72 }}
              placeholder="Khoá học dạy gì, học thế nào"
              {...txt("summary")}
            />
          </Field>
          <div className="grid gap-3.5 md:grid-cols-2">
            <Field label="Dành cho ai" error={save.err("audience")}>
              <input
                className="input"
                maxLength={300}
                placeholder="Ví dụ: Người mới, chưa từng cầm vợt"
                {...txt("audience")}
              />
            </Field>
            <Field label="Mục tiêu sau khoá" error={save.err("goal")}>
              <input
                className="input"
                maxLength={300}
                placeholder="Ví dụ: Chơi được trận đôi đúng luật"
                {...txt("goal")}
              />
            </Field>
          </div>
          <div className="field">
            <span className="label">Thời lượng mỗi buổi theo size lớp</span>
            <div className="overflow-x-auto rounded-[14px] bg-[var(--color-soft)] p-1">
              <table className="w-full text-[14px]">
                <tbody>
                  {FORMATS.map((f) => (
                    <tr key={f.value}>
                      <td className="px-3 py-2 font-semibold whitespace-nowrap">
                        Lớp {f.label}
                      </td>
                      {COURSE_MINUTES.map((m) => {
                        const on = (v.durations[f.value] ?? []).includes(m);
                        return (
                          <td key={m} className="px-3 py-2">
                            <label className="flex items-center gap-2 whitespace-nowrap">
                              <input
                                type="checkbox"
                                className="size-4 accent-[var(--color-navy)]"
                                checked={on}
                                onChange={() => {
                                  const cur = v.durations[f.value] ?? [];
                                  set("durations", {
                                    ...v.durations,
                                    [f.value]: on
                                      ? cur.filter((x) => x !== m)
                                      : [...cur, m].sort((a, b) => a - b),
                                  });
                                }}
                              />
                              {m} phút
                            </label>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="field">
            <span className="label">Nội dung / kỹ thuật được học</span>
            <LinesEditor
              label="Kỹ năng"
              items={v.skills}
              onChange={(a) => set("skills", a)}
              addLabel="Thêm kỹ năng"
              max={40}
              placeholder="Ví dụ: Giao bóng và trả giao bóng"
            />
            {save.err("skills") && (
              <span className="err">{save.err("skills")}</span>
            )}
          </div>
        </div>

        <div className="mt-4">
          <SaveBar
            save={save}
            label={course ? "Lưu khoá học" : "Tạo khoá học"}
          />
        </div>
      </form>
      {course && (
        <form
          action={deleteCourse}
          className="divide-row mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-3.5"
        >
          <input type="hidden" name="id" value={course.id} />
          <span className="min-w-0 text-[13px] text-faint">
            Xoá khoá học: lớp, nhu cầu, video đang gắn khoá này sẽ để trống phần
            khoá.
          </span>
          <ConfirmButton
            message={`Xoá khoá học "${course.title}"? Việc này không hoàn tác được.`}
          >
            Xoá khoá học
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
