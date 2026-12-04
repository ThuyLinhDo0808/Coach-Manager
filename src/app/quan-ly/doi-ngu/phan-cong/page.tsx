import { requirePerm } from "@/lib/auth";
import { getPlanChoices } from "@/lib/coach-plans";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import { addDays, vnDate, vnIso } from "@/lib/time";
import { AssignView } from "./view";

export const metadata = { title: "Phân công khoá" };

// Dạy chính / trợ giảng của từng lớp, và người dạy từng buổi 14 ngày tới (dạy thay). Đổi người qua popup (?lop=).
export default async function PhanCongPage({ searchParams }: { searchParams: Promise<{ lop?: string }> }) {
  const session = await requirePerm("phan-cong");
  const sp = await searchParams;
  const t = await teachingFor(session);
  const today = vnDate();
  const [classes, members, sessions, enrollments, plans] = await Promise.all([
    t.classes(), t.members(), t.sessionsBetween(vnIso(today, "00:00"), vnIso(addDays(today, 15), "00:00")), t.enrollments(), getPlanChoices(session.coach.id),
  ]);
  const people = peopleOf(members);
  const students: Record<string, number> = {};
  for (const e of enrollments) if (e.class_id && e.status !== "nghi") students[e.class_id] = (students[e.class_id] ?? 0) + 1;
  return (
    <AssignView
      base={session.base}
      today={today}
      classes={classes.filter((c) => c.status === "dang-dien-ra" || c.status === "sap-dien-ra")}
      sessions={sessions.filter((s) => s.status === "du-kien" && s.kind === "day").sort((a, b) => a.starts_at.localeCompare(b.starts_at))}
      coaches={withRole(people, "coach", "chu")}
      assistants={withRole(people, "tro-giang")}
      people={people}
      students={students}
      lop={sp.lop}
      plans={plans}
    />
  );
}
