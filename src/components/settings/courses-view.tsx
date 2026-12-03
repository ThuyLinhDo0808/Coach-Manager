import Link from "next/link";
import { seedPrograms } from "@/app/quan-ly/cai-dat/actions";
import { Icon } from "@/components/icon";
import { CourseForm } from "@/components/settings/course-form";
import { SettingsShell } from "@/components/settings/shell";
import type { CourseAdmin } from "@/lib/settings-types";
import { PROGRAMS } from "@/lib/teaching";

const BASE = "/quan-ly/cai-dat/mau-khoa";

export function CoursesView({
  courses,
  selectedId,
  isNew,
}: {
  courses: CourseAdmin[];
  selectedId?: string;
  isNew?: boolean;
}) {
  // Máy tính luôn mở sẵn một mẫu; điện thoại chỉ mở form khi đã chọn.
  const picked = isNew
    ? null
    : (courses.find((c) => c.id === selectedId) ?? null);
  const shown = isNew ? null : (picked ?? courses[0] ?? null);
  const formOpenOnMobile = isNew || Boolean(picked);
  const nextSort = courses.reduce((m, c) => Math.max(m, c.sort), -1) + 1;
  const showForm = isNew || shown;
  const have = new Set(courses.map((c) => c.title.trim().toLowerCase()));
  const missing = PROGRAMS.filter((p) => !have.has(p.toLowerCase()));

  return (
    <SettingsShell
      on="mau-khoa"
      sub={`${courses.length} khoá học`}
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
            <form
              action={seedPrograms}
              className="mb-3 rounded-[14px] bg-[var(--color-soft)] p-3 text-[13px]"
            >
              <div className="text-muted">Chưa có: {missing.join(", ")}.</div>
              <button className="btn sm primary mt-2">
                <Icon name="plus" size={14} /> Tạo {missing.length} khoá còn
                thiếu
              </button>
            </form>
          )}
          {courses.length === 0 && (
            <div className="text-muted">Chưa có khoá học nào.</div>
          )}
          {courses.map((c) => (
            <Link
              key={c.id}
              href={`${BASE}?id=${c.id}`}
              scroll={false}
              className={`flex items-center justify-between gap-2.5 rounded-[14px] px-3 py-3 ${shown?.id === c.id ? "md:bg-[var(--color-soft)]" : "hover:bg-page"}`}
            >
              <b className="min-w-0 truncate font-medium">{c.title}</b>
              <span
                className={`flex-none text-xs font-semibold ${c.is_public ? "text-good" : "text-faint"}`}
              >
                {c.is_public ? "Công khai" : "Nháp"}
              </span>
            </Link>
          ))}
        </div>

        {showForm ? (
          <div className={`min-w-0 ${formOpenOnMobile ? "" : "hide-m"}`}>
            <Link
              href={BASE}
              scroll={false}
              className="only-m mb-3 inline-flex items-center gap-1 text-[13px] font-semibold text-faint"
            >
              <Icon name="left" size={15} /> Danh sách khoá học
            </Link>
            <CourseForm
              key={shown?.id ?? "moi"}
              course={shown}
              nextSort={nextSort}
            />
          </div>
        ) : (
          <div className="card hide-m text-muted">
            Chọn một khoá học ở bên trái để sửa.
          </div>
        )}
      </div>
    </SettingsShell>
  );
}
