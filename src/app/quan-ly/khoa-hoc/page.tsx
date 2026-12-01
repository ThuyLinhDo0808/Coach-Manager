import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { ClassForm } from "@/components/class-form";
import { Icon } from "@/components/icon";
import { requirePerm } from "@/lib/auth";
import { formatVnd } from "@/lib/format";
import { CLASS_STATUSES, type ClassStatus } from "@/lib/teaching";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";

export const metadata = { title: "Lớp" };

export default async function KhoaHocLopPage({ searchParams }: { searchParams: Promise<{ tt?: string; them?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("lop");
  const Z = session.base;
  const t = await teachingFor(session);
  const [classes, venues, courses, enrollments, members] = await Promise.all([t.classes(), t.venues(), t.courses(), t.enrollments(), t.members()]);
  const people = peopleOf(members);
  const canEdit = session.perms.includes("lop-sua");
  const sessions = await t.sessionsOfClasses(classes.map((c) => c.id));
  const tab = (CLASS_STATUSES.some((s) => s.value === sp.tt) ? sp.tt : "dang-dien-ra") as ClassStatus | "tuyen";
  const isRecruitTab = sp.tt === "tuyen";
  const list = isRecruitTab ? classes.filter((c) => c.is_recruiting && c.status !== "huy" && c.status !== "da-ket-thuc") : classes.filter((c) => c.status === tab);
  const count = (s: ClassStatus) => classes.filter((c) => c.status === s).length;
  const tabs: [string, string, number][] = [
    ["dang-dien-ra", "Đang diễn ra", count("dang-dien-ra")],
    ["sap-dien-ra", "Sắp diễn ra", count("sap-dien-ra")],
    ["tuyen", "Đang tuyển", classes.filter((c) => c.is_recruiting && c.status !== "huy" && c.status !== "da-ket-thuc").length],
    ["da-ket-thuc", "Đã kết thúc", count("da-ket-thuc")],
    ["huy", "Đã huỷ", count("huy")],
  ];

  return (
    <>
      <PageHead icon="book" color="indigo" title="Lớp" sub={`${count("dang-dien-ra")} lớp đang diễn ra · ${count("sap-dien-ra")} sắp diễn ra`}>
        {canEdit && (
          <Link href={`${Z}/khoa-hoc?them=1`} className="btn primary">
            <Icon name="plus" /> Tạo lịch học
          </Link>
        )}
      </PageHead>

      {sp.them && canEdit && (
        <ClassForm
          courses={courses}
          venues={venues.map((v) => ({ id: v.id, name: v.name }))}
          coaches={withRole(people, "coach", "chu")}
          assistants={withRole(people, "tro-giang")}
          meId={session.userId}
        />
      )}

      <div className="seg mb-3.5">
        {tabs.map(([v, l, n]) => (
          <Link key={v} href={`${Z}/khoa-hoc?tt=${v}`} className={(isRecruitTab ? "tuyen" : tab) === v ? "on" : ""}>
            {l} {n}
          </Link>
        ))}
      </div>

      {list.length === 0 ? (
        <div className="card text-muted">
          Chưa có lớp nào ở mục này. Bấm <b>Tạo lịch học</b> để mở lớp từ một mẫu khoá.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const ss = sessions.filter((s) => s.class_id === c.id && s.status !== "huy");
            const done = ss.filter((s) => s.status === "da-day").length;
            const enrolled = enrollments.filter((e) => e.class_id === c.id && e.status === "dang-hoc").length;
            const venue = venues.find((v) => v.id === c.venue_id)?.name;
            const coach = people.find((p) => p.id === c.main_coach_id)?.name;
            const pct = ss.length ? Math.round((done / ss.length) * 100) : 0;
            return (
              <Link key={c.id} href={`${Z}/khoa-hoc/${c.id}`} className="card flex flex-col gap-3 transition-transform hover:-translate-y-0.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-faint">{courses.find((x) => x.id === c.course_id)?.title ?? "Lớp riêng"}</div>
                    <h3 className="h3 mt-0.5 mb-0 truncate text-[16px]">{c.title}</h3>
                  </div>
                  {c.is_recruiting ? <span className="pill good">Đang tuyển</span> : c.price != null && <span className="num font-bold">{formatVnd(c.price)}</span>}
                </div>
                <div className="grid gap-1 text-[13.5px] text-muted">
                  <span className="flex items-center gap-2"><Icon name="cal" size={15} /> {c.schedule_text || "Chưa có lịch"}</span>
                  <span className="flex items-center gap-2"><Icon name="users" size={15} /> {[coach ? `Coach ${coach}` : null, venue].filter(Boolean).join(" · ") || "—"}</span>
                </div>
                <div className="mt-auto">
                  <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                    <span className="text-muted">Buổi <b className="display num text-[15px] text-ink">{done}/{ss.length}</b></span>
                    <span className="text-muted"><b className="display num text-[15px] text-ink">{enrolled}{c.max_students ? `/${c.max_students}` : ""}</b> học viên</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-page" aria-hidden>
                    <div className="h-full rounded-full bg-navy" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
