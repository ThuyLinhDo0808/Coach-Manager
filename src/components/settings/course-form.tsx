"use client";
import { SPORTS } from "@/lib/sports";

import { useState } from "react";
import { deleteCourse, saveCourse } from "@/app/quan-ly/cai-dat/actions";
import { ConfirmButton, SaveError, useSave } from "@/components/form-kit";
import { Icon } from "@/components/icon";
import { Switch } from "@/components/ui-kit";
import type { CourseAdmin } from "@/lib/settings-types";
import { slugify } from "@/lib/slug";
import { FORMATS, SKILLS } from "@/lib/teaching";

const COURSE_MINUTES = [60, 90, 120];
const str = (n: number | null | undefined) => (n == null ? "" : String(n));

/** Tiêu đề một khối trong form: số thứ tự tròn + tên + chú thích. */
function Block({
  n,
  title,
  hint,
  children,
}: {
  n: number;
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="grid gap-3 border-t border-[var(--color-line)] pt-5 first:border-t-0 first:pt-0">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-6 flex-none items-center justify-center rounded-full bg-[var(--color-soft)] text-[12px] font-semibold text-muted">
          {n}
        </span>
        <div className="min-w-0">
          <h3 className="text-[15px] font-semibold">{title}</h3>
          {hint && <p className="text-[13px] text-faint">{hint}</p>}
        </div>
      </div>
      <div className="grid gap-3.5 md:pl-9">{children}</div>
    </section>
  );
}

/**
 * Đào tạo › Chương trình học (03/12/2026; tên cũ "Khoá học"): thông tin một khoá để hiển thị trên trang chủ Academy — giới thiệu, thời lượng mỗi buổi
 * theo size lớp, nội dung / kỹ thuật được học. Form gửi kèm các trường không hiện (giáo án, giá, cam kết…) để không mất dữ liệu.
 */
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
    sport: course?.sport ?? "pickleball",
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
  const [skill, setSkill] = useState("");
  const save = useSave(saveCourse, v);
  type V = typeof v;
  const set = <K extends keyof V>(k: K, val: V[K]) =>
    setV((p) => ({ ...p, [k]: val }));
  const toggleMinutes = (fmt: string, m: number) => {
    const cur = v.durations[fmt] ?? [];
    set("durations", {
      ...v.durations,
      [fmt]: cur.includes(m)
        ? cur.filter((x) => x !== m)
        : [...cur, m].sort((a, b) => a - b),
    });
  };
  const addSkill = () => {
    const s = skill.trim();
    if (!s || v.skills.length >= 40) return;
    set("skills", [...v.skills, s.slice(0, 200)]);
    setSkill("");
  };

  return (
    <div className="card min-w-0 !p-0">
      <form onSubmit={save.onSubmit} noValidate>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-line)] px-6 py-5">
          <div className="min-w-0">
            <span className="text-[13px] font-medium text-faint">
              Thông tin khoá học
            </span>
            <h2 className="truncate text-[22px] leading-tight font-semibold">
              {v.title || "Chương trình học mới"}
            </h2>
          </div>
          <label className="flex flex-none items-center gap-2.5 rounded-full bg-[var(--color-soft)] py-1.5 pr-3.5 pl-2 text-[13px] font-medium">
            <Switch
              checked={v.is_public}
              onChange={(b) => set("is_public", b)}
              label="Hiện trên trang chủ"
            />
            {v.is_public ? "Đang hiện trên trang chủ" : "Đang ẩn (nháp)"}
          </label>
        </header>

        <div className="grid gap-6 px-6 py-6">
          <SaveError save={save} />

          <Block
            n={1}
            title="Giới thiệu"
            hint="Học viên đọc phần này đầu tiên trên trang chủ."
          >
            <div className="field">
              <label htmlFor="co_title">
                Tên khoá học{" "}
                <span className="font-normal text-faint">
                  · /khoa-hoc/{course?.slug ?? (slugify(v.title) || "…")}
                </span>
              </label>
              <input
                id="co_title"
                className="input"
                maxLength={120}
                placeholder="Ví dụ: Cơ bản"
                value={v.title}
                onChange={(e) => set("title", e.target.value)}
              />
              {save.err("title") && (
                <span className="err">{save.err("title")}</span>
              )}
            </div>
            <div className="field">
              <label htmlFor="co_sport">
                Môn{" "}
                <span className="font-normal text-faint">
                  · khoá hiện ở khu môn này trên trang Academy
                </span>
              </label>
              <select
                id="co_sport"
                className="input"
                value={v.sport}
                onChange={(e) => set("sport", e.target.value)}
              >
                {SPORTS.map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.label}
                  </option>
                ))}
              </select>
              {save.err("sport") && (
                <span className="err">{save.err("sport")}</span>
              )}
            </div>
            <div className="field">
              <label htmlFor="co_sum">Mô tả</label>
              <textarea
                id="co_sum"
                className="input"
                maxLength={300}
                rows={3}
                placeholder="Chương trình dạy gì, học thế nào — 2–3 câu"
                value={v.summary}
                onChange={(e) => set("summary", e.target.value)}
              />
              <span className="text-right text-[12px] text-faint">
                {v.summary.length}/300
              </span>
            </div>
            <div className="grid gap-3.5 md:grid-cols-2">
              <div className="field">
                <label htmlFor="co_aud">Dành cho ai</label>
                <input
                  id="co_aud"
                  className="input"
                  maxLength={300}
                  placeholder="Ví dụ: Người mới, chưa từng cầm vợt"
                  value={v.audience}
                  onChange={(e) => set("audience", e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="co_goal">Mục tiêu sau khoá</label>
                <input
                  id="co_goal"
                  className="input"
                  maxLength={300}
                  placeholder="Ví dụ: Chơi được trận đôi đúng luật"
                  value={v.goal}
                  onChange={(e) => set("goal", e.target.value)}
                />
              </div>
            </div>
          </Block>

          <Block
            n={2}
            title="Thời lượng mỗi buổi"
            hint="Chọn các thời lượng trung tâm mở cho từng size lớp."
          >
            <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
              {FORMATS.map((f) => {
                const picked = v.durations[f.value] ?? [];
                return (
                  <div
                    key={f.value}
                    className={`rounded-[16px] p-3.5 ${picked.length ? "bg-[var(--color-soft)]" : "shadow-[var(--ring)]"}`}
                  >
                    <div className="mb-2.5 flex items-baseline justify-between gap-2">
                      <b className="text-[15px] font-semibold">Lớp {f.label}</b>
                      <span className="text-[12px] text-faint">
                        {picked.length
                          ? `${picked.length} lựa chọn`
                          : "Không mở"}
                      </span>
                    </div>
                    <div className="flex gap-1.5">
                      {COURSE_MINUTES.map((m) => {
                        const on = picked.includes(m);
                        return (
                          <button
                            key={m}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleMinutes(f.value, m)}
                            className={`h-9 flex-1 rounded-full text-[13px] font-semibold transition-colors ${on ? "bg-navy text-[var(--color-on)]" : "bg-card text-muted shadow-[var(--ring)] hover:text-ink"}`}
                          >
                            {m}′
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </Block>

          <Block
            n={3}
            title="Nội dung / kỹ thuật được học"
            hint="Bấm chọn kỹ năng có sẵn; thiếu thì gõ thêm ở ô dưới. Hiện thành danh sách trên trang chủ."
          >
            {/* Kỹ năng tạo sẵn (03/12/2026): bấm để thêm / bỏ, cùng bộ kỹ năng coach chấm điểm sau buổi. */}
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kỹ năng có sẵn">
              {SKILLS.map(([key, label]) => {
                const on = v.skills.some((x) => x.trim().toLowerCase() === label.toLowerCase());
                return (
                  <button
                    key={key}
                    type="button"
                    className={`chip ${on ? "on" : ""}`}
                    aria-pressed={on}
                    onClick={() =>
                      set(
                        "skills",
                        on
                          ? v.skills.filter((x) => x.trim().toLowerCase() !== label.toLowerCase())
                          : [...v.skills, label],
                      )
                    }
                  >
                    {on ? <Icon name="check" size={13} /> : <Icon name="plus" size={13} />} {label}
                  </button>
                );
              })}
            </div>
            {v.skills.length > 0 ? (
              <ol className="grid gap-2">
                {v.skills.map((s, i) => (
                  <li
                    key={i}
                    className="flex items-center gap-3 rounded-[14px] bg-[var(--color-soft)] py-2 pr-2 pl-3"
                  >
                    <span className="inline-flex size-6 flex-none items-center justify-center rounded-full bg-card text-[12px] font-semibold text-muted">
                      {i + 1}
                    </span>
                    <input
                      className="min-w-0 flex-1 bg-transparent text-[14px] outline-none"
                      value={s}
                      maxLength={200}
                      aria-label={`Kỹ năng ${i + 1}`}
                      onChange={(e) =>
                        set(
                          "skills",
                          v.skills.map((x, j) =>
                            j === i ? e.target.value : x,
                          ),
                        )
                      }
                    />
                    <button
                      type="button"
                      className="inline-flex size-8 flex-none items-center justify-center rounded-full text-faint hover:bg-card hover:text-ink"
                      onClick={() =>
                        set(
                          "skills",
                          v.skills.filter((_, j) => j !== i),
                        )
                      }
                      aria-label={`Bỏ kỹ năng ${s}`}
                    >
                      <Icon name="x" size={15} />
                    </button>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="rounded-[14px] border border-dashed border-[var(--color-line)] px-4 py-3 text-[13px] text-faint">
                Chưa có kỹ năng nào.
              </p>
            )}
            <div className="flex gap-2">
              <input
                className="input flex-1"
                maxLength={200}
                placeholder="Kỹ năng khác, ví dụ: Trả giao bóng"
                value={skill}
                onChange={(e) => setSkill(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addSkill();
                  }
                }}
                aria-label="Kỹ năng mới"
              />
              <button
                type="button"
                className="btn"
                onClick={addSkill}
                disabled={!skill.trim()}
              >
                <Icon name="plus" size={15} /> Thêm kỹ năng
              </button>
            </div>
          </Block>
        </div>

        <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-[var(--color-line)] px-6 py-4">
          {save.saved && (
            <span className="pill good mr-auto" role="status">
              Đã lưu
            </span>
          )}
          <button className="btn primary" disabled={save.pending}>
            {save.pending
              ? "Đang lưu…"
              : course
                ? "Lưu khoá học"
                : "Tạo khoá học"}
          </button>
        </footer>
      </form>
      {course && (
        <form
          action={deleteCourse}
          className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-line)] px-6 py-3.5"
        >
          <input type="hidden" name="id" value={course.id} />
          <span className="min-w-0 text-[12.5px] text-faint">
            Xoá khoá: lớp, nhu cầu, video đang gắn khoá này sẽ để trống phần
            khoá.
          </span>
          <ConfirmButton
            message={`Xoá chương trình học "${course.title}"? Việc này không hoàn tác được.`}
            className="btn sm ghost text-bad"
          >
            Xoá chương trình học
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
