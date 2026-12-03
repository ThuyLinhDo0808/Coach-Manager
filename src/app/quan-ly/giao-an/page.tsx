import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { CurriculumEditor } from "@/components/curriculum-editor";
import { Icon } from "@/components/icon";
import { PLAN_AUDIENCES, PLAN_MINUTES, PLAN_SESSIONS, type CoursePlan } from "@/lib/course-plans";
import { requireOwner } from "@/lib/owner";
import { getCourseTemplates } from "@/lib/settings-data";
import { serverClient } from "@/lib/supabase/server";

export const metadata = { title: "Giáo án" };

/**
 * Đào tạo › Giáo án (03/12/2026): trái là các khoá học, phải là giáo án của khoá. Trong thẻ giáo án chọn 10 / 20 / 30 buổi
 * (nội dung khác nhau), thời lượng 120 phút (gốc) hoặc 90 / 60 phút (ít nội dung hơn) và đối tượng (mẫu: chưa chơi thể thao).
 */
export default async function GiaoAnPage({ searchParams }: { searchParams: Promise<{ id?: string; s?: string; m?: string; a?: string }> }) {
  const sp = await searchParams;
  const session = await requireOwner();
  const Z = session.base;
  const courses = await getCourseTemplates(session.coach.id);
  const course = courses.find((c) => c.id === sp.id) ?? courses[0] ?? null;
  const db = await serverClient();
  const { data, error } = await db.from("course_plans").select("id, course_id, sessions, minutes, audience, note, lessons").eq("coach_id", session.coach.id);
  const all = (error ? [] : (data ?? [])) as CoursePlan[];
  const mine = all.filter((p) => p.course_id === course?.id);

  const sessions = PLAN_SESSIONS.includes(Number(sp.s)) ? Number(sp.s) : 10;
  const minutes = PLAN_MINUTES.includes(Number(sp.m)) ? Number(sp.m) : 120;
  const audience = PLAN_AUDIENCES.some((a) => a.value === sp.a) ? sp.a! : "moi";
  const plan = mine.find((p) => p.sessions === sessions && p.minutes === minutes && p.audience === audience) ?? null;
  const base120 = minutes !== 120 ? mine.find((p) => p.sessions === sessions && p.minutes === 120 && p.audience === audience) : undefined;

  return (
    <>
      <PageHead icon="file" color="indigo" title="Giáo án" sub="Giáo án 10 / 20 / 30 buổi cho từng khoá — 120 phút là gốc, 60 / 90 phút nội dung ít hơn">
        <Link href={`${Z}/cai-dat/mau-khoa`} className="btn">
          <Icon name="book" /> Khoá học
        </Link>
      </PageHead>
      {error && <div className="err mb-4">Database chưa có bảng giáo án — cần chạy migration 20261223000000_course_plans.sql.</div>}
      {courses.length === 0 ? (
        <div className="card text-muted">
          Chưa có khoá học nào. Tạo khoá học ở{" "}
          <Link href={`${Z}/cai-dat/mau-khoa`} className="font-semibold text-ink underline">
            Đào tạo › Khoá học
          </Link>
          .
        </div>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
          <div className="card">
            <h2 className="h2">Khoá học</h2>
            {courses.map((c) => {
              const ps = all.filter((p) => p.course_id === c.id && p.minutes === 120 && p.audience === "moi").map((p) => p.sessions).sort((a, b) => a - b);
              const any = all.some((p) => p.course_id === c.id);
              return (
                <Link
                  key={c.id}
                  href={`${Z}/giao-an?id=${c.id}`}
                  scroll={false}
                  className={`flex items-center justify-between gap-2.5 rounded-[14px] px-2.5 py-[11px] ${course?.id === c.id ? "bg-[var(--color-soft)]" : "hover:bg-page"}`}
                >
                  <b className="min-w-0 truncate">{c.title}</b>
                  {ps.length ? (
                    <span className="flex-none text-[13px] text-faint">{ps.join(" · ")} buổi</span>
                  ) : any ? (
                    <span className="pill n">Có giáo án</span>
                  ) : (
                    <span className="pill warn">Chưa có</span>
                  )}
                </Link>
              );
            })}
          </div>
          {course && (
            <CurriculumEditor
              key={`${course.id}-${sessions}-${minutes}-${audience}-${plan?.id ?? "moi"}`}
              courseId={course.id}
              courseTitle={course.title}
              sessions={sessions}
              minutes={minutes}
              audience={audience}
              plan={plan ? { id: plan.id, lessons: plan.lessons, note: plan.note } : null}
              copy={base120 ? { label: `giáo án ${sessions} buổi · 120 phút`, lessons: base120.lessons } : null}
              base={`${Z}/giao-an?id=${course.id}`}
              has={mine.map((p) => `${p.sessions}|${p.minutes}|${p.audience}`)}
            />
          )}
        </div>
      )}
    </>
  );
}
