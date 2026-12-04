import Link from "next/link";
import { updateClass, updateSession } from "@/app/quan-ly/_actions/teaching";
import { PageHead } from "@/components/admin-shell";
import { Avatar } from "@/components/avatar";
import { PlanPicker } from "@/components/plan-picker";
import { planGroups, type PlanChoices } from "@/lib/plan-options";
import { Popup } from "@/components/popup";
import type { Person } from "@/lib/teaching-data";
import type { ClassRow, SessionRow } from "@/lib/teaching";
import { dayLabel, vnDate, vnTime } from "@/lib/time";

export type AssignData = {
  base: string;
  today: string;
  classes: ClassRow[];
  sessions: SessionRow[];
  coaches: Person[];
  assistants: Person[];
  people: Person[];
  students: Record<string, number>;
  lop?: string;
  /** Giáo án của từng khoá (04/12): giáo án trung tâm (phiên bản của khoá học) hoặc giáo án riêng của coach chính. */
  plans?: PlanChoices;
};

const planValue = (c: ClassRow) => (c.coach_plan_id ? `coach:${c.coach_plan_id}` : `center:${c.course_plan_id ?? ""}`);

// Bảng có viền (04/12, chủ sản phẩm: "nhìn không rõ, thêm lines"): khung viền, hàng tiêu đề nền đậm, vạch giữa các hàng và cột.
const BOX = "overflow-hidden rounded-[14px] border border-[var(--color-line)]";
const HEAD = "hide-m grid divide-x divide-white/15 bg-[var(--color-navy)] text-[12.5px] font-semibold text-[var(--color-on)]";
const TH = "px-4 py-2.5";
const ROW = "grid border-[var(--color-line)] transition-colors hover:bg-[var(--color-hover)] md:divide-x md:divide-[var(--color-line)]";
const TD = "flex min-w-0 items-center px-4 py-3";
const COLS_C = "md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)_130px]";

/**
 * Phân công khoá (04/12, chủ sản phẩm): MỘT bảng các lớp đang chạy — coach chính, trợ giảng, buổi tiếp theo. Lớp có buổi
 * hôm nay tô xanh. "Đổi người" mở popup: đổi coach chính / trợ giảng của lớp, hoặc thay người cho từng buổi 14 ngày tới
 * (buổi không phải coach chính dạy thì ghi "dạy thay").
 */
export function AssignView(d: AssignData) {
  const here = `${d.base}/doi-ngu/phan-cong`;
  const person = (id: string | null) => d.people.find((p) => p.id === id);
  const cls = (id: string | null) => d.classes.find((c) => c.id === id);
  const isSub = (s: SessionRow) => {
    const c = cls(s.class_id);
    return Boolean(c?.main_coach_id && s.teacher_id && s.teacher_id !== c.main_coach_id);
  };
  const noCoach = d.classes.filter((c) => !c.main_coach_id).length;
  const editC = d.lop ? cls(d.lop) : undefined;
  const sessionsOf = (id: string) => d.sessions.filter((s) => s.class_id === id);
  const label = (s: SessionRow) => `${vnDate(s.starts_at) === d.today ? "Hôm nay" : dayLabel(vnDate(s.starts_at))} ${vnTime(s.starts_at)}${s.seq ? ` · buổi ${s.seq}` : ""}`;

  const who = (id: string | null, none: string, warn = false) => {
    const p = person(id);
    if (!p) return warn ? <span className="pill bad">{none}</span> : <span className="text-faint">{none}</span>;
    return (
      <span className="flex min-w-0 items-center gap-2">
        <Avatar name={p.name} size={28} soft />
        <span className="truncate font-medium">{p.name}</span>
      </span>
    );
  };
  const nextCell = (s: SessionRow, today: boolean) => (
    <span className="min-w-0">
      <span className={`block truncate text-[13.5px] ${today ? "font-semibold text-good" : ""}`}>{label(s)}</span>
      {isSub(s) && <span className="block truncate text-[12.5px] text-warn">{person(s.teacher_id)?.name} dạy thay</span>}
    </span>
  );
  const planCell = (c: ClassRow) => {
    if (c.coach_plan_id) {
      const p = d.plans?.coach.find((x) => x.id === c.coach_plan_id);
      return (
        <span className="min-w-0">
          <span className="pill lime">Riêng · {person(p?.owner_id ?? null)?.name ?? "coach"}</span>
          <span className="mt-0.5 block truncate text-[12.5px] text-faint">{p?.title}</span>
        </span>
      );
    }
    const p = d.plans?.center.find((x) => x.id === c.course_plan_id);
    return (
      <span className="min-w-0">
        <span className="block font-medium">Trung tâm</span>
        <span className="block truncate text-[12.5px] text-faint">{p?.label ?? "Tự chọn theo số buổi"}</span>
      </span>
    );
  };
  const options = (list: Person[], none: string) => [
    <option key="" value="">{none}</option>,
    ...list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>),
  ];

  return (
    <>
      <PageHead icon="team" color="teal" title="Phân công khoá" sub="Ai dạy khoá nào. Khoá có buổi hôm nay tô xanh." />

      {noCoach > 0 && (
        <div className="mb-4 flex flex-wrap gap-2">
          <span className="pill bad">{noCoach} khoá chưa có coach</span>
        </div>
      )}

      <section className="card">
        {d.classes.length === 0 ? (
          <div className="py-8 text-center text-[13px] text-faint">Chưa có khoá nào đang chạy.</div>
        ) : (
          <div className={BOX}>
            <div className={`${HEAD} ${COLS_C}`}>
              <span className={TH}>Khoá</span><span className={TH}>Coach chính</span><span className={TH}>Trợ giảng</span><span className={TH}>Giáo án</span><span className={TH}>Buổi tiếp theo</span><span className={TH} />
            </div>
            {d.classes.map((c, i) => {
              const next = sessionsOf(c.id)[0];
              const today = next && vnDate(next.starts_at) === d.today;
              return (
                <div key={c.id} className={`${ROW} ${i ? "border-t" : "max-md:border-t-0 md:border-t"} grid-cols-[minmax(0,1fr)_auto] ${COLS_C} ${today ? "!bg-[var(--color-goodbg)]" : ""}`}>
                  <div className={TD}>
                    <div className="min-w-0">
                      <Link href={`${d.base}/khoa-hoc/${c.id}`} className="block truncate font-semibold hover:underline">{c.title}</Link>
                      <span className="block truncate text-[12.5px] text-faint">
                        {[c.schedule_text, `${d.students[c.id] ?? 0}${c.max_students ? `/${c.max_students}` : ""} học viên`].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                  </div>
                  <div className={`hide-m ${TD}`}>{who(c.main_coach_id, "Chưa có coach", true)}</div>
                  <div className={`hide-m ${TD}`}>{who(c.assistant_id, "—")}</div>
                  <div className={`hide-m ${TD}`}>{planCell(c)}</div>
                  <div className={`hide-m ${TD}`}>{next ? nextCell(next, today) : <span className="text-faint">—</span>}</div>
                  <div className={`${TD} justify-end`}><Link href={`${here}?lop=${c.id}`} scroll={false} className="btn sm">Đổi người</Link></div>
                  <div className="only-m col-span-2 grid gap-1 px-4 pb-3 text-[13px]">
                    <span className="flex min-w-0 items-center gap-2"><span className="w-[90px] flex-none text-faint">Coach chính</span>{who(c.main_coach_id, "Chưa có coach", true)}</span>
                    <span className="flex min-w-0 items-center gap-2"><span className="w-[90px] flex-none text-faint">Trợ giảng</span>{who(c.assistant_id, "—")}</span>
                    <span className="flex min-w-0 items-center gap-2"><span className="w-[90px] flex-none text-faint">Giáo án</span>{planCell(c)}</span>
                    {next && <span className="flex min-w-0 items-center gap-2"><span className="w-[90px] flex-none text-faint">Buổi tới</span>{nextCell(next, today)}</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {editC && (
        <Popup closeHref={here} title={`Đổi người · ${editC.title}`} width={600}>
          <form action={updateClass} className="grid gap-3">
            <input type="hidden" name="id" value={editC.id} />
            <input type="hidden" name="back" value={here} />
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="field">
                <label htmlFor="pc_main">Coach chính</label>
                <select id="pc_main" name="main_coach_id" className="input" defaultValue={editC.main_coach_id ?? ""}>{options(d.coaches, "Chưa có coach")}</select>
              </div>
              <div className="field">
                <label htmlFor="pc_asst">Trợ giảng</label>
                <select id="pc_asst" name="assistant_id" className="input" defaultValue={editC.assistant_id ?? ""}>{options(d.assistants, "Không có trợ giảng")}</select>
              </div>
            </div>
            {d.plans && (
              <div className="field">
                <label htmlFor="pc_plan">Giáo án</label>
                <input type="hidden" name="plan_was" value={planValue(editC)} />
                <PlanPicker
                  id="pc_plan"
                  name="plan"
                  defaultValue={planValue(editC)}
                  groups={planGroups(d.plans, d.coaches, editC.course_id)}
                  hint="Giáo án riêng chỉ chọn được của coach chính khoá này. Nội dung các buổi chưa dạy đổi theo giáo án mới."
                />
              </div>
            )}
            <div className="flex justify-end"><button className="btn primary">Lưu cho cả khoá</button></div>
          </form>

          {sessionsOf(editC.id).length > 0 && (
            <div className="mt-5 border-t border-[var(--color-line)] pt-4">
              <h3 className="mb-1 font-semibold">Thay người từng buổi</h3>
              <p className="mb-2 text-[12.5px] text-faint">Chọn coach khác coach chính thì buổi đó được ghi là dạy thay.</p>
              <div className={BOX}>
                {sessionsOf(editC.id).map((s, i) => (
                  <form key={s.id} action={updateSession} className={`flex flex-wrap items-center gap-2 px-3 py-2 ${i ? "border-t border-[var(--color-line)]" : ""} ${vnDate(s.starts_at) === d.today ? "bg-[var(--color-goodbg)]" : ""}`}>
                    <input type="hidden" name="id" value={s.id} />
                    <input type="hidden" name="back" value={`${here}?lop=${editC.id}`} />
                    <span className="min-w-[150px] flex-1 text-[13.5px] font-medium">{label(s)}{isSub(s) && <span className="text-[12.5px] text-warn"> · dạy thay</span>}</span>
                    <select name="teacher_id" className="input h-9 w-[220px] text-[13px]" defaultValue={s.teacher_id ?? editC.main_coach_id ?? ""} aria-label={`Coach dạy ${label(s)}`}>
                      {options(d.coaches, "Chưa có coach").map((o) => (o.key && o.key === editC.main_coach_id ? <option key={o.key} value={o.key}>{person(o.key)?.name} (chính)</option> : o))}
                    </select>
                    <button className="btn sm">Lưu</button>
                  </form>
                ))}
              </div>
            </div>
          )}
        </Popup>
      )}
    </>
  );
}
