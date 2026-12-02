import Link from "next/link";
import { seedPrograms } from "@/app/quan-ly/cai-dat/actions";
import { Icon } from "@/components/icon";
import { CourseForm } from "@/components/settings/course-form";
import { SettingsShell } from "@/components/settings/shell";
import { formatVnd } from "@/lib/format";
import { kindLabel } from "@/lib/labels";
import type { CourseAdmin } from "@/lib/settings-types";
import { PROGRAMS } from "@/lib/teaching";

const BASE = "/quan-ly/cai-dat/mau-khoa";

export function CoursesView({
  courses,
  classCounts,
  venues,
  selectedId,
  isNew,
}: {
  courses: CourseAdmin[];
  classCounts: Record<string, number>;
  venues: { id: string; name: string }[];
  selectedId?: string;
  isNew?: boolean;
}) {
  // Máy tính luôn mở sẵn một mẫu; điện thoại chỉ mở form khi đã chọn.
  const picked = isNew ? null : (courses.find((c) => c.id === selectedId) ?? null);
  const shown = isNew ? null : (picked ?? courses[0] ?? null);
  const formOpenOnMobile = isNew || Boolean(picked);
  const totalClasses = Object.values(classCounts).reduce((a, b) => a + b, 0);
  const nextSort = courses.reduce((m, c) => Math.max(m, c.sort), -1) + 1;
  const showForm = isNew || shown;
  const have = new Set(courses.map((c) => c.title.trim().toLowerCase()));
  const missing = PROGRAMS.filter((p) => !have.has(p.toLowerCase()));

  return (
    <SettingsShell
      on="mau-khoa"
      sub={`${courses.length} khoá học · ${totalClasses} lớp đã mở`}
      act={
        <Link href={`${BASE}?moi=1`} className="btn primary">
          <Icon name="plus" /> Tạo khoá học
        </Link>
      }
    >
      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className={`card ${formOpenOnMobile ? "hide-m" : ""}`}>
          <h2 className="h2">Khoá học</h2>
          {missing.length > 0 && (
            <form action={seedPrograms} className="mb-3 rounded-[14px] bg-[var(--color-soft)] p-3 text-[13px]">
              <div className="text-muted">Chưa có: {missing.join(", ")}.</div>
              <button className="btn sm primary mt-2">
                <Icon name="plus" size={14} /> Tạo {missing.length} khoá còn thiếu
              </button>
            </form>
          )}
          {courses.length === 0 && <div className="text-muted">Chưa có khoá học nào.</div>}
          {courses.map((c) => {
            const price = c.price_full ?? c.price_single;
            const line = [kindLabel(c.kind), c.session_count ? `${c.session_count} buổi` : null, price != null ? formatVnd(price)!.replace("đ", " đ") : null].filter(Boolean).join(" · ");
            return (
              <Link key={c.id} href={`${BASE}?id=${c.id}`} scroll={false} className={`flex items-center gap-2.5 rounded-[14px] px-2.5 py-[11px] ${shown?.id === c.id ? "md:bg-[var(--color-soft)]" : "hover:bg-page"}`}>
                <div className="min-w-0 flex-1">
                  <b className="block truncate">{c.title}</b>
                  <div className="truncate text-[13px] text-faint">{line}</div>
                </div>
                <div className="flex-none text-right">
                  <div className="num font-bold">{classCounts[c.id] ?? 0} lớp</div>
                  <div className={`text-xs font-semibold ${c.is_public ? "text-good" : "text-faint"}`}>{c.is_public ? "Công khai" : "Nháp"}</div>
                </div>
              </Link>
            );
          })}
        </div>

        {showForm ? (
          <div className={`min-w-0 ${formOpenOnMobile ? "" : "hide-m"}`}>
            <Link href={BASE} scroll={false} className="only-m mb-3 inline-flex items-center gap-1 text-[13px] font-semibold text-faint">
              <Icon name="left" size={15} /> Danh sách khoá học
            </Link>
            <CourseForm key={shown?.id ?? "moi"} course={shown} venues={venues} nextSort={nextSort} />
          </div>
        ) : (
          <div className="card hide-m text-muted">Chọn một khoá học ở bên trái để sửa.</div>
        )}
      </div>
    </SettingsShell>
  );
}
