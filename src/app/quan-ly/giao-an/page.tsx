import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { CurriculumEditor } from "@/components/curriculum-editor";
import { Icon } from "@/components/icon";
import { requireOwner } from "@/lib/owner";
import { getCourseTemplates } from "@/lib/settings-data";

export const metadata = { title: "Giáo án" };

/** Giáo án của từng khoá học (02/12/2026): mục riêng, tách khỏi trang Khoá học. */
export default async function GiaoAnPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams;
  const session = await requireOwner();
  const Z = session.base;
  const courses = await getCourseTemplates(session.coach.id);
  const shown = courses.find((c) => c.id === id) ?? courses[0] ?? null;
  return (
    <>
      <PageHead icon="file" color="indigo" title="Giáo án" sub="Nội dung từng buổi của mỗi khoá học — lớp mới mở lấy theo giáo án này">
        <Link href={`${Z}/cai-dat/mau-khoa`} className="btn">
          <Icon name="book" /> Khoá học
        </Link>
      </PageHead>
      {courses.length === 0 ? (
        <div className="card text-muted">
          Chưa có khoá học nào. Tạo khoá học ở{" "}
          <Link href={`${Z}/cai-dat/mau-khoa`} className="font-semibold text-ink underline">
            Lớp & khoá học › Khoá học
          </Link>
          .
        </div>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
          <div className="card">
            <h2 className="h2">Khoá học</h2>
            {courses.map((c) => (
              <Link
                key={c.id}
                href={`${Z}/giao-an?id=${c.id}`}
                scroll={false}
                className={`flex items-center justify-between gap-2.5 rounded-[14px] px-2.5 py-[11px] ${shown?.id === c.id ? "bg-[var(--color-soft)]" : "hover:bg-page"}`}
              >
                <b className="min-w-0 truncate">{c.title}</b>
                <span className={`pill ${c.curriculum.length ? "n" : "warn"}`}>{c.curriculum.length ? `${c.curriculum.length} buổi` : "Chưa có"}</span>
              </Link>
            ))}
          </div>
          {shown && <CurriculumEditor key={shown.id} id={shown.id} title={shown.title} curriculum={shown.curriculum} />}
        </div>
      )}
    </>
  );
}
