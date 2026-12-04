"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deletePlan, savePlan } from "@/app/quan-ly/lich-tuyen-sinh/actions";
import { ConfirmButton } from "@/components/form-kit";
import { Icon } from "@/components/icon";
import { ImageUpload } from "@/components/settings/media";
import { Field, Switch } from "@/components/ui-kit";
import { DEFAULT_FEE_NOTE, defaultTitle, planState, SIZE_OPTIONS, weekdayOf, type AdmissionPlan, type PlanRow } from "@/lib/admission-plans";
import type { FormState } from "@/lib/settings-types";
import { SPORTS } from "@/lib/sports";

const LIST = "/quan-ly/lich-tuyen-sinh";
const EMPTY_ROW: PlanRow = { date: "", start: "18:00", end: "20:00", course: "", size: "1:4", venue: "", coach: "" };
/** Ô chọn có sẵn danh sách; giá trị cũ không còn trong danh sách vẫn giữ để không mất chữ. */
const withValue = (list: string[], v: string) => (v && !list.includes(v) ? [v, ...list] : list);

export function AdmissionPlanForm({
  plan,
  month,
  centre,
  courses,
  venues,
  coaches,
  hotline,
}: {
  plan: AdmissionPlan | null;
  month: string;
  centre: string;
  courses: string[];
  venues: string[];
  coaches: string[];
  hotline: string;
}) {
  const [v, setV] = useState({
    id: plan?.id ?? "",
    title: plan?.title ?? defaultTitle(month, centre),
    month: plan?.month ?? month,
    sport: plan?.sport ?? "pickleball",
    intro: plan?.intro ?? "",
    fee_note: plan?.fee_note ?? DEFAULT_FEE_NOTE,
    hotline: plan?.hotline ?? hotline,
    image_url: plan?.image_url ?? "",
    rows: plan?.rows?.length ? plan.rows : [{ ...EMPTY_ROW }],
  });
  const [state, setState] = useState<FormState>(null);
  const [pending, start] = useTransition();
  // Công tắc "Đang tuyển sinh" của bài này (05/12/2026): bật = hiện ở mục Tuyển sinh của trang Academy.
  const [open, setOpen] = useState(plan?.status === "da-dang");
  type V = typeof v;
  const set = <K extends keyof V>(k: K, val: V[K]) => setV((p) => ({ ...p, [k]: val }));
  const setRow = (i: number, patch: Partial<PlanRow>) => setV((p) => ({ ...p, rows: p.rows.map((r, j) => (j === i ? { ...r, ...patch } : r)) }));
  // Thêm dòng: chép dòng cuối (trừ ngày) để nhập nhanh các buổi cùng khoá / sân / coach.
  const addRow = () => setV((p) => ({ ...p, rows: [...p.rows, { ...(p.rows.at(-1) ?? EMPTY_ROW), date: "" }] }));
  const err = (k: string) => (!pending && state && !state.ok ? state.errors?.[k] : undefined);
  const save = () => start(async () => setState(await savePlan(null, { ...v, status: open ? "da-dang" : "nhap" })));
  // Trạng thái đã lưu (chưa tính công tắc đang gạt dở).
  const saved = plan ? planState(plan, month) : null;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={LIST} className="inline-flex items-center gap-1 text-[13px] font-semibold text-faint">
          <Icon name="left" size={15} /> Danh sách lịch tuyển sinh
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {saved && <span className={`pill ${saved.tone}`}>{saved.label}</span>}
          {state?.ok && !pending && (
            <span className="pill good" role="status">
              {state.message}
            </span>
          )}
          <button type="button" className="btn primary" disabled={pending} onClick={save}>
            {pending ? "Đang lưu…" : plan ? "Lưu" : "Tạo bài tuyển sinh"}
          </button>
        </div>
      </div>
      <div className="card flex items-center justify-between gap-3">
        <div className="min-w-0">
          <b>Đang tuyển sinh</b>
          <div className="text-[13px] text-faint">
            {open
              ? v.month < month
                ? "Tháng tuyển sinh đã qua — trang Academy tự ẩn bài này. Tắt đi cho gọn."
                : "Bài này hiện ở mục Tuyển sinh của trang Academy. Tắt khi đợt tuyển sinh kết thúc."
              : "Tắt: bài chỉ đội ngũ thấy. Bật rồi bấm Lưu để hiện ở mục Tuyển sinh của trang Academy."}
          </div>
        </div>
        <Switch checked={open} onChange={setOpen} label="Đang tuyển sinh" />
      </div>
      {state && !state.ok && !pending && (
        <p className="err" role="alert">
          {state.message} {err("rows")}
        </p>
      )}

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="card grid gap-3">
          <Field label="Tiêu đề" error={err("title")}>
            <input className="input text-base font-semibold" maxLength={160} value={v.title} onChange={(e) => set("title", e.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Tháng tuyển sinh" error={err("month")}>
              <input type="month" className="input" value={v.month} onChange={(e) => set("month", e.target.value)} />
            </Field>
            <Field label="Môn" error={err("sport")}>
              <select className="input" value={v.sport} onChange={(e) => set("sport", e.target.value)}>
                {SPORTS.map((x) => (
                  <option key={x.key} value={x.key}>
                    {x.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Giới thiệu ngắn" hint="không bắt buộc" error={err("intro")}>
            <textarea className="input" maxLength={1000} style={{ minHeight: 72 }} placeholder="Ví dụ: Khai giảng liên tục, lớp nhỏ tối đa 4 học viên, coach kèm sát từng người." value={v.intro} onChange={(e) => set("intro", e.target.value)} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
            <Field label="Học phí" error={err("fee_note")}>
              <input className="input" maxLength={300} value={v.fee_note} onChange={(e) => set("fee_note", e.target.value)} />
            </Field>
            <Field label="Hotline phòng tuyển sinh" error={err("hotline")}>
              <input className="input num" inputMode="tel" maxLength={30} placeholder="09xx xxx xxx" value={v.hotline} onChange={(e) => set("hotline", e.target.value)} />
            </Field>
          </div>
        </div>
        <div className="card">
          <ImageUpload kind="tuyen-sinh" value={v.image_url} onChange={(u) => set("image_url", u)} label="Ảnh tuyển sinh" hint="Ảnh / poster đợt tuyển sinh, hiện cạnh bảng lịch" />
          {err("image_url") && <span className="err">{err("image_url")}</span>}
        </div>
      </div>

      <div className="card overflow-hidden !p-0">
        <h2 className="h2 px-5 pt-4">
          <span>
            Lịch tuyển sinh
            <span className="sub mt-0.5 block font-normal">Mỗi dòng một khoá dự kiến khai giảng; thứ tự tự xếp theo ngày khi lưu.</span>
          </span>
          <button type="button" className="btn sm" onClick={addRow} disabled={v.rows.length >= 60}>
            <Icon name="plus" size={14} /> Thêm dòng
          </button>
        </h2>
        <div className="hide-m grid grid-cols-[36px_150px_70px_122px_122px_minmax(0,1.2fr)_96px_minmax(0,1.2fr)_minmax(0,1fr)_40px] gap-2 border-t border-[var(--color-line)] bg-[var(--color-soft)] px-5 py-2 text-[12.5px] font-medium text-faint">
          <span>STT</span>
          <span>Ngày</span>
          <span>Thứ</span>
          <span>Bắt đầu</span>
          <span>Kết thúc</span>
          <span>Khoá học</span>
          <span>Size lớp</span>
          <span>Sân học dự kiến</span>
          <span>Coach phụ trách</span>
          <span />
        </div>
        {v.rows.map((r, i) => {
          const e = (k: keyof PlanRow) => err(`rows.${i}.${k}`);
          const bad = (k: keyof PlanRow) => (e(k) ? "border-[var(--color-bad)]" : "");
          return (
            <div key={i} className="grid grid-cols-2 items-center gap-2 border-t border-[var(--color-line)] px-5 py-2.5 md:grid-cols-[36px_150px_70px_122px_122px_minmax(0,1.2fr)_96px_minmax(0,1.2fr)_minmax(0,1fr)_40px]">
              <span className="num text-[13px] text-faint">
                <span className="only-m">Dòng </span>
                {i + 1}
              </span>
              <input type="date" aria-label={`Ngày dòng ${i + 1}`} className={`input ${bad("date")}`} value={r.date} onChange={(x) => setRow(i, { date: x.target.value })} title={e("date")} />
              <span className="text-[13.5px] text-muted">{weekdayOf(r.date) || <span className="text-faint">—</span>}</span>
              <input type="time" aria-label={`Giờ bắt đầu dòng ${i + 1}`} className={`input ${bad("start")}`} value={r.start} onChange={(x) => setRow(i, { start: x.target.value })} />
              <input type="time" aria-label={`Giờ kết thúc dòng ${i + 1}`} className={`input ${bad("end")}`} value={r.end} onChange={(x) => setRow(i, { end: x.target.value })} title={e("end")} />
              <select aria-label={`Khoá học dòng ${i + 1}`} className={`input col-span-2 md:col-span-1 ${bad("course")}`} value={r.course} onChange={(x) => setRow(i, { course: x.target.value })} title={e("course")}>
                <option value="">Chọn khoá học…</option>
                {withValue(courses, r.course).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select aria-label={`Size lớp dòng ${i + 1}`} className="input" value={r.size} onChange={(x) => setRow(i, { size: x.target.value })}>
                {withValue(SIZE_OPTIONS, r.size).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select aria-label={`Sân dòng ${i + 1}`} className="input" value={r.venue} onChange={(x) => setRow(i, { venue: x.target.value })}>
                <option value="">Chưa chốt sân</option>
                {withValue(venues, r.venue).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select aria-label={`Coach dòng ${i + 1}`} className="input" value={r.coach} onChange={(x) => setRow(i, { coach: x.target.value })}>
                <option value="">Chưa phân coach</option>
                {withValue(coaches, r.coach).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <button type="button" className="btn sm ghost justify-self-end" aria-label={`Bỏ dòng ${i + 1}`} title="Bỏ dòng" onClick={() => set("rows", v.rows.filter((_, j) => j !== i))}>
                <Icon name="x" size={15} />
              </button>
            </div>
          );
        })}
        {v.rows.length === 0 && <p className="border-t border-[var(--color-line)] px-5 py-4 text-[13.5px] text-faint">Chưa có dòng nào. Bấm “Thêm dòng”.</p>}
      </div>

      {plan && (
        <form action={deletePlan} className="flex justify-end">
          <input type="hidden" name="id" value={plan.id} />
          <ConfirmButton message="Xoá lịch tuyển sinh này? Nếu đang đăng, trang chính cũng gỡ xuống.">Xoá lịch tuyển sinh</ConfirmButton>
        </form>
      )}
    </div>
  );
}
