import { PageHead } from "@/components/admin-shell";
import { RangeSeg } from "@/components/range-seg";
import { requirePerm } from "@/lib/auth";
import { monthRange } from "@/lib/money";
import { moneyDb } from "@/lib/money-data";
import { monthReport } from "@/lib/report";
import { reportDb } from "@/lib/split-data";
import { monthlyTotals, revenueBreakdown, statRange, type RevenueEntry } from "@/lib/stats";
import { serverClient } from "@/lib/supabase/server";
import { peopleOf, teachingFor } from "@/lib/teaching-data";
import { vnDate, vnIso } from "@/lib/time";
import { RevenueStats } from "./view";

export const metadata = { title: "Thống kê doanh thu" };

export default async function ThongKePage({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("thong-ke");
  const thisMonth = vnDate().slice(0, 7);
  const { n, months, first, last } = statRange(sp.thang, thisMonth);
  const from = `${first}-01`;
  const to = monthRange(last).to;
  const t = await teachingFor(session);
  const db = await serverClient();
  const [ledger, summary, sessions, classes, enrollments, members, entries] = await Promise.all([
    (await moneyDb(session.coach.id)).ledgerBetween(from, to),
    (await reportDb(session.coach.id)).summary(first, last),
    t.sessionsBetween(vnIso(from, "00:00"), vnIso(to, "00:00")),
    t.classes(),
    t.enrollments(),
    t.members(),
    db
      .from("split_entries")
      .select("session_id, student_id, enrollment_id, base_amount, party_kind, party_user_id")
      .eq("coach_id", session.coach.id)
      .gte("month", first)
      .lte("month", last)
      .limit(50000)
      .then((r) => (r.error ? [] : (r.data ?? [])) as RevenueEntry[]),
  ]);
  const series = monthlyTotals(ledger, months);
  const done = sessions.filter((s) => s.status === "da-day");
  const people = peopleOf(members);
  const b = revenueBreakdown(entries, new Map(sessions.map((s) => [s.id, s.class_id])), classes, enrollments);

  return (
    <>
      <PageHead icon="chart" color="amber" title="Thống kê doanh thu" sub={`${n} tháng gần nhất · ${first.slice(5)}/${first.slice(0, 4)} – ${last.slice(5)}/${last.slice(0, 4)}`}>
        <RangeSeg path="/quan-ly/thong-ke" n={n} />
      </PageHead>
      <RevenueStats
        base={session.base}
        months={months}
        taught={months.map((m) => monthReport(summary, m).revenue)}
        cashIn={series.map((s) => s.thu)}
        hours={Math.round(done.reduce((h, s) => h + (new Date(s.ends_at).getTime() - new Date(s.starts_at).getTime()) / 3_600_000, 0))}
        sessions={done.length}
        students={b.students}
        byProgram={b.byProgram}
        byFormat={b.byFormat}
        byCoach={b.byCoach.map((c) => ({ ...c, name: people.find((p) => p.id === c.key)?.name ?? "Chưa rõ coach" }))}
        fresh={b.fresh}
        repeat={b.repeat}
      />
    </>
  );
}
