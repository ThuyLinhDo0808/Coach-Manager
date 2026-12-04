import { requirePerm } from "@/lib/auth";
import { isMonth, monthRange } from "@/lib/money";
import { payoutDb, reportDb, splitDb } from "@/lib/split-data";
import { teachingFor } from "@/lib/teaching-data";
import { vnDate, vnIso } from "@/lib/time";
import { IncomeView } from "./view";

export const metadata = { title: "Thu nhập của tôi" };


export default async function ThuNhapPage({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("thu-nhap");
  const me = session.userId;
  const month = isMonth(sp.thang) ? sp.thang : vnDate().slice(0, 7);
  const { from, to } = monthRange(month);
  const r = await reportDb(session.coach.id);
  const t = await teachingFor(session);
  const [entries, due, payouts, closed, sessions, classes] = await Promise.all([
    r.myEntries(me, month, month), (await payoutDb(session.coach.id)).assistantDue(month), r.myPayouts(me), (await splitDb(session.coach.id)).closedMonths(),
    t.sessionsBetween(vnIso(from, "00:00"), vnIso(to, "00:00")), t.classes(),
  ]);
  const mine = entries.filter((e) => e.party_kind === "coach" || e.party_kind === "sale");
  const myDue = due.filter((d) => d.assistant_id === me && d.sessions > 0);
  const teach = mine.filter((e) => e.party_kind === "coach").reduce((s, e) => s + e.amount, 0);
  const close = mine.filter((e) => e.party_kind === "sale").reduce((s, e) => s + e.amount, 0);
  const assist = myDue.reduce((s, d) => s + d.amount, 0);
  const isClosed = closed.includes(month);
  const className = (id: string | null) => classes.find((c) => c.id === id)?.title ?? "Lớp";

  // Gộp theo buổi: phần dạy và phần chốt của mỗi buổi.
  const bySession = [...new Set(mine.map((e) => e.session_id))].map((sid) => {
    const s = sessions.find((x) => x.id === sid);
    const rows = mine.filter((e) => e.session_id === sid);
    return {
      sid, s,
      teach: rows.filter((e) => e.party_kind === "coach").reduce((n, e) => n + e.amount, 0),
      teachStudents: rows.filter((e) => e.party_kind === "coach").length,
      close: rows.filter((e) => e.party_kind === "sale").reduce((n, e) => n + e.amount, 0),
      closeStudents: rows.filter((e) => e.party_kind === "sale").length,
      date: rows[0]?.entry_date ?? "",
    };
  }).sort((a, b) => a.date.localeCompare(b.date));

  return <IncomeView month={month} isClosed={isClosed} teach={teach} close={close} assist={assist} bySession={bySession} myDue={myDue} payouts={payouts} className={className} />;
}
