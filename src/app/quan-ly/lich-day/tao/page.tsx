import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { ClassForm } from "@/components/class-form";
import { Icon } from "@/components/icon";
import { closerCandidates } from "@/components/closer-select";
import type { Member } from "@/lib/types";
import { requirePerm } from "@/lib/auth";
import { getPlanChoices } from "@/lib/coach-plans";
import { getCoachHours, schedulesOf } from "@/lib/coach-hours-data";
import { addDays, vnDate, vnIso } from "@/lib/time";
import { getCourseOptions } from "@/lib/settings-data";
import { readServicePrices, readTeachPrices } from "@/lib/teach-price";
import { peopleOf, teachingFor, withRole } from "@/lib/teaching-data";
import { readRules } from "@/lib/venue-price";

export const metadata = { title: "Tạo khoá học" };

/**
 * Tạo khoá học: lớp tạo sau khi đã chốt với học viên và thống nhất lịch sân — học phí theo Chi phí đào tạo, ưu đãi,
 * tiền sân, coach và từng buổi học; các buổi vào Lịch dạy.
 */
export default async function TaoLichDayPage() {
  const session = await requirePerm("lop-sua");
  const Z = session.base;
  const t = await teachingFor(session);
  const [venues, classes, members, students, enrollments, plans, courses] = await Promise.all([
    t.venues(), t.classes(), t.members(), t.students(), t.enrollments(), getPlanChoices(session.coach.id), getCourseOptions(session.coach.id),
  ]);
  // Lịch coach (khung giờ dạy, khoá lịch, buổi đang dạy 6 tháng tới) để chỉ cho chọn coach trống ở mọi buổi của khoá mới.
  const today = vnDate();
  const [hrs, upcoming] = await Promise.all([getCoachHours(session.coach.id, { fromDay: today }), t.sessionsBetween(vnIso(today, "00:00"), vnIso(addDays(today, 200), "00:00"))]);
  const busy = new Set(enrollments.filter((e) => e.status === "dang-hoc").map((e) => e.student_id));
  const closers = closerCandidates(members.map((m) => ({ ...m, role: m.role as Member["role"], roles: m.roles ?? undefined }))).map((m) => ({ id: m.user_id, name: m.display_name ?? "Thành viên" }));
  const people = peopleOf(members);
  const coaches = withRole(people, "coach", "chu");
  const schedules = schedulesOf(coaches.map((c) => c.id), hrs, upcoming, classes);
  // Số thứ tự kế tiếp cho từng cặp Khoá học + Hình thức (K01, K02…).
  const nextNo: Record<string, number> = {};
  for (const c of classes) {
    if (!c.program || !c.format || c.code_no == null) continue;
    const k = `${c.program}|${c.format}`;
    nextNo[k] = Math.max(nextNo[k] ?? 1, c.code_no + 1);
  }
  return (
    <>
      <PageHead icon="plus" color="cyan" title="Tạo khoá học" sub="Sau khi đã chốt học viên và lịch sân: chọn khoá học, hình thức, thời lượng — học phí tự tính theo Chi phí đào tạo">
        <Link href={`${Z}/lich-day`} className="btn">
          <Icon name="cal" /> Xem Lịch dạy
        </Link>
      </PageHead>
      <ClassForm
        nextNo={nextNo}
        venues={venues.map((v) => ({ id: v.id, name: v.name, rules: readRules((v as { price_rules?: unknown }).price_rules) }))}
        prices={readTeachPrices((session.coach.settings as { teach_prices?: unknown } | null)?.teach_prices)}
        services={readServicePrices((session.coach.settings as { service_prices?: unknown } | null)?.service_prices)}
        coaches={coaches}
        schedules={schedules}
        assistants={withRole(people, "tro-giang")}
        meId={session.userId}
        closers={closers}
        plans={plans}
        courses={courses}
        students={students.filter((s) => s.status !== "da-nghi").map((s) => ({ id: s.id, name: s.full_name, phone: s.phone, busy: busy.has(s.id) }))}
      />
    </>
  );
}
