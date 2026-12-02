import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHead } from "@/components/admin-shell";
import { requirePerm } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";
import { teachingFor } from "@/lib/teaching-data";
import { dmy, vnDate } from "@/lib/time";
import { importDuprFile } from "./actions";
import { DuprSyncButton } from "@/components/dupr-sync-button";
import { NEXUSZONE_API_URL } from "@/lib/env";

export const metadata = { title: "DUPR học viên" };

type RosterRow = { dupr_id: string; name: string | null; doubles: number | null; singles: number | null; imported_at: string };

const TABS = [
  ["co-id", "Có DUPR ID"],
  ["chua-id", "Chưa có ID"],
] as const;

// Điểm DUPR theo DUPR ID: nhập file thành viên club DUPR của trung tâm, hoặc lấy điểm NexusZone đã biết.
export default async function DuprPage({ searchParams }: { searchParams: Promise<{ tt?: string }> }) {
  const sp = await searchParams;
  const session = await requirePerm("hoc-vien-sua");
  const t = await teachingFor(session);
  const db = await serverClient();
  const [students, roster] = await Promise.all([
    t.students(),
    db.from("dupr_roster").select("dupr_id, name, doubles, singles, imported_at").eq("coach_id", session.coach.id).then((r) => (r.data ?? []) as RosterRow[]),
  ]);
  const byId = new Map(roster.map((r) => [r.dupr_id, r]));
  const lastImport = roster.reduce<string | null>((m, r) => (!m || r.imported_at > m ? r.imported_at : m), null);
  const active = students.filter((s) => s.status !== "da-nghi");
  const withId = active.filter((s) => s.dupr_id);
  const tab = sp.tt === "chua-id" ? "chua-id" : "co-id";
  const rows = (tab === "co-id" ? withId : active.filter((s) => !s.dupr_id)).sort((a, b) => a.full_name.localeCompare(b.full_name, "vi"));
  const date = (iso: string | null | undefined) => (iso ? dmy(vnDate(iso), true) : "—");

  return (
    <>
      <PageHead icon="users" color="violet" title="DUPR học viên" sub={`${withId.length}/${active.length} học viên có DUPR ID`} />

      <div className="mb-4 grid gap-4 md:grid-cols-2">
        <section className="card">
          <h2 className="h2">Nhập file thành viên club DUPR</h2>
          <ol className="mb-3 list-decimal pl-5 text-[14px] text-muted">
            <li>Mở dupr.com → club của trung tâm → <b>Members</b> → <b>Export CSV</b>.</li>
            <li>Chọn file vừa tải ở đây. Học viên có DUPR ID trùng trong file được cập nhật điểm đôi.</li>
          </ol>
          <ActionForm action={importDuprFile} className="grid gap-3">
            <input name="file" type="file" accept=".csv,text/csv" required className="block w-full text-[14px] text-muted file:mr-3 file:rounded-full file:border-0 file:bg-[var(--color-soft)] file:px-4 file:py-2.5 file:font-semibold file:text-navy" aria-label="File thành viên DUPR" />
            <Submit className="btn primary w-fit" pendingText="Đang nhập…">Nhập file</Submit>
          </ActionForm>
          <p className="mt-2 text-[13px] text-faint">{lastImport ? `Lần nhập gần nhất ${date(lastImport)} · ${roster.length} thành viên trong file.` : "Chưa nhập file nào. Nên nhập mỗi tuần hoặc sau mỗi giải."}</p>
        </section>
        <section className="card">
          <h2 className="h2">Lấy điểm từ NexusZone</h2>
          <p className="mb-3 text-[14px] text-muted">
            Học viên nào chơi ở các CLB trên NexusZone Play thì điểm DUPR thường đã có sẵn ở đó. Điểm cũng tự về mỗi khi CLB nhập file DUPR mới, và khi học viên đã liên kết sửa DUPR ID trong hồ sơ Play.
          </p>
          <DuprSyncButton apiUrl={NEXUSZONE_API_URL} label="Lấy điểm mới nhất" className="btn navy w-fit" emptyHint="Chưa có điểm mới hơn cho học viên nào." />
        </section>
      </div>

      <div className="seg mb-3.5">
        {TABS.map(([k, label]) => (
          <Link key={k} href={`${session.base}/hoc-vien/dupr?tt=${k}`} className={tab === k ? "on" : ""}>
            {label} {k === "co-id" ? withId.length : active.length - withId.length}
          </Link>
        ))}
      </div>

      <div className="card">
        {rows.length === 0 && (
          <div className="text-muted">{tab === "co-id" ? "Chưa học viên nào có DUPR ID. Điền ID ở hồ sơ học viên (Sửa thông tin)." : "Học viên nào cũng đã có DUPR ID."}</div>
        )}
        {rows.length > 0 && (
          <>
            <table className="tbl hide-m">
              <thead>
                <tr><th>Học viên</th><th>DUPR ID</th><th className="text-right!">DUPR hiện tại</th><th>Cập nhật</th><th>File DUPR</th></tr>
              </thead>
              <tbody>
                {rows.map((s) => {
                  const r = s.dupr_id ? byId.get(s.dupr_id) : undefined;
                  return (
                    <tr key={s.id}>
                      <td><Link href={`${session.base}/hoc-vien/${s.id}?sua=1`}><b>{s.full_name}</b></Link></td>
                      <td className="num">{s.dupr_id ?? <span className="text-faint">—</span>}</td>
                      <td className="num text-right font-semibold">{s.dupr_current ?? <span className="text-faint">—</span>}</td>
                      <td className="num text-muted">{date(s.dupr_rated_at)}</td>
                      <td>{!s.dupr_id ? <span className="text-faint">—</span> : r ? <span className="pill good">Có{r.name ? ` · ${r.name}` : ""}</span> : <span className="pill n">Không có trong file</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="only-m">
              {rows.map((s, i) => {
                const r = s.dupr_id ? byId.get(s.dupr_id) : undefined;
                return (
                  <Link key={s.id} href={`${session.base}/hoc-vien/${s.id}?sua=1`} className={`flex items-center justify-between gap-3 py-[11px] ${i ? "divide-row" : ""}`}>
                    <div className="min-w-0">
                      <b className="block truncate">{s.full_name}</b>
                      <div className="text-[13px] text-faint">{s.dupr_id ? [`ID ${s.dupr_id}`, r ? "có trong file" : "không có trong file", s.dupr_rated_at ? date(s.dupr_rated_at) : null].filter(Boolean).join(" · ") : "Chưa có DUPR ID · bấm để điền"}</div>
                    </div>
                    <span className="num shrink-0 font-semibold">{s.dupr_current ?? <span className="text-faint">—</span>}</span>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </div>
    </>
  );
}
