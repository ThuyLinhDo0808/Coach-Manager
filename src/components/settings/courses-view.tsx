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
      <div className="grid items-start gap-4 md:grid-cols-[280px_minmax(0,1fr)]">
        <nav
          className={`card !p-2.5 ${formOpenOnMobile ? "hide-m" : ""}`}
          aria-label="Danh sách khoá học"
        >
          <div className="px-2.5 pt-1.5 pb-2 text-[13px] font-medium text-faint">
            Chương trình học · {courses.length}
          </div>
          {courses.length === 0 && (
            <div className="px-2.5 pb-2 text-[13px] text-muted">
              Chưa có khoá học nào.
            </div>
          )}
          {courses.map((c) => {
            const on = shown?.id === c.id;
            return (
              <Link
                key={c.id}
                href={`${BASE}?id=${c.id}`}
                scroll={false}
                className={`flex items-center gap-3 rounded-[14px] px-2.5 py-2.5 ${on ? "md:bg-[var(--color-soft)]" : "hover:bg-[var(--color-hover)]"}`}
              >
                <span
                  className={`inline-flex size-9 flex-none items-center justify-center rounded-[12px] text-[13px] font-semibold ${on ? "bg-navy text-[var(--color-on)]" : "bg-[var(--color-soft)] text-muted"}`}
                >
                  {c.title
                    .replace(/^Lớp\s+/i, "")
                    .trim()
                    .charAt(0)
                    .toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[14px] font-medium">
                    {c.title}
                  </b>
                  <span
                    className={`flex items-center gap-1.5 text-[12px] ${c.is_public ? "text-good" : "text-faint"}`}
                  >
                    <i className="size-1.5 rounded-full bg-current" />
                    {c.is_public ? "Trên trang chủ" : "Nháp"}
                  </span>
                </span>
              </Link>
            );
          })}
          {missing.length > 0 && (
            <form
              action={seedPrograms}
              className="mt-2 rounded-[14px] border border-dashed border-[var(--color-line)] p-3 text-[12.5px]"
            >
              <div className="mb-2 text-faint">
                Còn thiếu {missing.length} khoá chuẩn: {missing.join(", ")}.
              </div>
              <button className="btn sm w-full justify-center">
                <Icon name="plus" size={14} /> Thêm {missing.length} khoá
              </button>
            </form>
          )}
        </nav>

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
