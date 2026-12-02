"use client";

import { useState } from "react";
import { deleteCourse, saveCourse } from "@/app/quan-ly/cai-dat/actions";
import { ConfirmButton, SaveBar, SaveError, useSave } from "@/components/form-kit";
import { Field, LinesEditor, SegPick, Switch, UnitInput } from "@/components/ui-kit";
import type { CourseAdmin } from "@/lib/settings-types";
import { slugify } from "@/lib/slug";
import { COURSE_KINDS } from "@/lib/types";

// Giáo án sửa ở mục riêng Lớp & khoá học › Giáo án (02/12/2026); form này vẫn gửi kèm giáo án đang có để không mất.
type Tab = "thong-tin" | "cam-ket" | "ket-qua";
const INFO_FIELDS = ["title", "kind", "cover_url", "summary", "audience", "goal", "session_count", "minutes_per_session", "max_students", "schedule_text", "venue_id", "price_full", "price_single", "price_note", "sort"];
const str = (n: number | null | undefined) => (n == null ? "" : String(n));


export function CourseForm({ course, venues, nextSort }: { course: CourseAdmin | null; venues: { id: string; name: string }[]; nextSort: number }) {
  const [tab, setTab] = useState<Tab>("thong-tin");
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
    curriculum: (course?.curriculum ?? []).map((s) => ({ title: s.title ?? "", content: s.content ?? "" })),
    commitments: [...(course?.commitments ?? [])],
    outcomes: [...(course?.outcomes ?? [])],
    is_public: course?.is_public ?? false,
    sort: String(course?.sort ?? nextSort),
  });
  const save = useSave(saveCourse, v);
  type V = typeof v;
  const set = <K extends keyof V>(k: K, val: V[K]) => setV((p) => ({ ...p, [k]: val }));
  type TextKey = { [K in keyof V]: V[K] extends string ? K : never }[keyof V];
  const txt = (k: TextKey) => ({
    value: v[k] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(k, e.target.value as V[typeof k]),
  });
  const infoError = INFO_FIELDS.some((k) => save.err(k));
  const tabs: { value: Tab; label: string }[] = [
    { value: "thong-tin", label: "Thông tin" },
    { value: "cam-ket", label: "Cam kết" },
    { value: "ket-qua", label: "Kết quả" },
  ];

  return (
    <div className="card min-w-0">
      <form onSubmit={save.onSubmit} noValidate>
        <h2 className="h2">
          <span className="min-w-0 truncate">{v.title || "Khoá học mới"}</span>
          <span className="flex flex-none items-center gap-2">
            <Switch checked={v.is_public} onChange={(b) => set("is_public", b)} label="Công khai" />
            <span className="text-[13px] font-medium">{v.is_public ? "Công khai" : "Nháp"}</span>
          </span>
        </h2>
        <div className="mb-3.5">
          <SegPick label="Phần của khoá học" options={tabs} value={tab} onChange={setTab} />
        </div>
        <div className="grid gap-3">
          <SaveError save={save} />
          {infoError && tab !== "thong-tin" && <div className="err">Phần Thông tin còn ô chưa đúng.</div>}
        </div>

        {tab === "thong-tin" && (
          <div className="grid gap-3.5 md:grid-cols-2">
            <Field label="Tên khoá" className="md:col-span-2" error={save.err("title")} hint={`/khoa-hoc/${course?.slug ?? (slugify(v.title) || "…")}`}>
              <input className="input" maxLength={120} placeholder="Ví dụ: Khoá Cơ bản cho người mới" {...txt("title")} />
            </Field>
            <Field label="Loại khoá" error={save.err("kind")}>
              <select className="input" {...txt("kind")}>
                {COURSE_KINDS.map((k) => (
                  <option key={k.value} value={k.value}>
                    {k.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Sân dạy" error={save.err("venue_id")}>
              <select className="input" {...txt("venue_id")}>
                <option value="">Chưa chọn sân</option>
                {venues.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Mô tả ngắn" className="md:col-span-2" error={save.err("summary")}>
              <textarea className="input" maxLength={300} style={{ minHeight: 64 }} {...txt("summary")} />
            </Field>
            <Field label="Dành cho ai" error={save.err("audience")}>
              <input className="input" maxLength={300} placeholder="Ví dụ: Chưa từng cầm vợt" {...txt("audience")} />
            </Field>
            <Field label="Mục tiêu" error={save.err("goal")}>
              <input className="input" maxLength={300} placeholder="Ví dụ: Chơi được trận đôi" {...txt("goal")} />
            </Field>
            <div className="grid grid-cols-3 gap-3 md:col-span-2">
              <Field label="Số buổi" error={save.err("session_count")}>
                <UnitInput unit="buổi" inputMode="numeric" maxLength={3} {...txt("session_count")} />
              </Field>
              <Field label="Mỗi buổi" error={save.err("minutes_per_session")}>
                <UnitInput unit="phút" inputMode="numeric" maxLength={3} {...txt("minutes_per_session")} />
              </Field>
              <Field label="Sĩ số" error={save.err("max_students")}>
                <UnitInput unit="người" inputMode="numeric" maxLength={3} {...txt("max_students")} />
              </Field>
            </div>
            <Field label="Học phí trọn khoá" error={save.err("price_full")}>
              <UnitInput unit="đ" inputMode="numeric" maxLength={13} {...txt("price_full")} />
            </Field>
            <Field label="Giá mỗi buổi" error={save.err("price_single")}>
              <UnitInput unit="đ" inputMode="numeric" maxLength={13} {...txt("price_single")} />
            </Field>
            <Field label="Ghi chú học phí" error={save.err("price_note")}>
              <input className="input" maxLength={200} placeholder="Ví dụ: Nhóm 2 người giảm 10%" {...txt("price_note")} />
            </Field>
            <Field label="Lịch học thường mở" error={save.err("schedule_text")}>
              <input className="input" maxLength={120} placeholder="Ví dụ: T3, T5 18:00" {...txt("schedule_text")} />
            </Field>
            <Field label="Link ảnh bìa" error={save.err("cover_url")}>
              <input className="input" inputMode="url" placeholder="https://…" {...txt("cover_url")} />
            </Field>
            <Field label="Thứ tự hiện" error={save.err("sort")}>
              <input className="input num" inputMode="numeric" maxLength={4} {...txt("sort")} />
            </Field>
          </div>
        )}

        {tab === "cam-ket" && (
          <div className="field">
            <span className="label">Cam kết với học viên</span>
            <LinesEditor label="Cam kết" items={v.commitments} onChange={(a) => set("commitments", a)} addLabel="Thêm cam kết" max={20} placeholder="Ví dụ: Học bù nếu báo nghỉ trước 12 giờ" />
            {save.err("commitments") && <span className="err">{save.err("commitments")}</span>}
          </div>
        )}

        {tab === "ket-qua" && (
          <div className="field">
            <span className="label">Kết quả sau khoá</span>
            <LinesEditor label="Kết quả" items={v.outcomes} onChange={(a) => set("outcomes", a)} addLabel="Thêm kết quả" max={20} placeholder="Ví dụ: Chơi trọn một trận đôi đúng luật" />
            {save.err("outcomes") && <span className="err">{save.err("outcomes")}</span>}
          </div>
        )}

        <div className="mt-4">
          <SaveBar save={save} label={course ? "Lưu khoá học" : "Tạo khoá học"} />
        </div>
      </form>
      {course && (
        <form action={deleteCourse} className="divide-row mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-3.5">
          <input type="hidden" name="id" value={course.id} />
          <span className="min-w-0 text-[13px] text-faint">Xoá khoá học: lớp, nhu cầu, video đang gắn khoá này sẽ để trống phần khoá.</span>
          <ConfirmButton message={`Xoá khoá học "${course.title}"? Việc này không hoàn tác được.`}>Xoá khoá học</ConfirmButton>
        </form>
      )}
    </div>
  );
}
