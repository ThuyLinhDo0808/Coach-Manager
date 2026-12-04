import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { LEAD_COLS, LeadCard, LeadRow, type Trial } from "@/components/lead-card";
import { LeadDetail } from "@/components/lead-detail";
import { NewLeadForm } from "@/components/new-lead-form";
import { getAdminCourses, getLeadNotes, getLeads, getMembers } from "@/lib/admin-data";
import { can, requirePerm } from "@/lib/auth";
import { payoutDb } from "@/lib/split-data";
import { serverClient } from "@/lib/supabase/server";
import { vnDate } from "@/lib/time";
import { headers } from "next/headers";
import { LeadOffers } from "@/components/lead-offers";
import { moneyDb } from "@/lib/money-data";
import { getSettings } from "@/lib/settings";
import { teachingFor } from "@/lib/teaching-data";
import { BOARD_STATUSES, closeRate, countByStatus, isOverdue, OPEN_STATUSES } from "@/lib/leads";
import { LEAD_STATUSES, ROLE_LABEL, type LeadStatus } from "@/lib/types";

export const metadata = { title: "Nhu cầu & chốt khoá" };

type Search = { id?: string; cot?: string; sale?: string; them?: string; xem?: string };

export default async function NhuCauPage({ searchParams }: { searchParams: Promise<Search> }) {
  const sp = await searchParams;
  const session = await requirePerm("tuyen-sinh");
  const [allLeads, members, courses] = await Promise.all([
    getLeads(session.coach.id),
    getMembers(session.coach.id),
    getAdminCourses(session.coach.id),
  ]);
  const leads = sp.sale ? allLeads.filter((l) => (sp.sale === "chua-giao" ? !l.assigned_to : l.assigned_to === sp.sale)) : allLeads;
  const counts = countByStatus(leads);
  const open = OPEN_STATUSES.reduce((n, s) => n + counts[s], 0);
  const rate = closeRate(leads);
  const selected = sp.id ? (allLeads.find((l) => l.id === sp.id) ?? null) : null;
  const notes = selected ? await getLeadNotes(selected.id) : [];
  const t = await teachingFor(session);
  // Buổi học thử của các nhu cầu: hiện trên thẻ (Học thử 05/12 · 18:00 / Đã học thử) và trong chi tiết (đã học xong / không đến, thu phí).
  const { data: trialRows } = await (await serverClient())
    .from("class_sessions")
    .select("id, lead_id, starts_at, venue_id, status, trial_fee_paid")
    .eq("coach_id", session.coach.id)
    .eq("kind", "hoc-thu")
    .not("lead_id", "is", null)
    .order("starts_at");
  const trials = (trialRows ?? []) as Trial[];
  const lastTrial = (leadId: string) => trials.filter((x) => x.lead_id === leadId).at(-1);
  const rules = getSettings(session.coach.settings).rules;
  const [classes, venues, students] = selected ? await Promise.all([t.classes(), t.venues(), t.students()]) : [[], [], []];
  const offers = selected ? await (await moneyDb(session.coach.id)).offersOfLead(selected.id) : [];
  // Ảnh chuyển khoản (kho riêng tư, đường dẫn ký tạm 1 giờ) và phí học thử còn để trừ.
  const proofMap = can(session, "xac-nhan-tien") ? await (await payoutDb(session.coach.id)).proofUrls(offers.map((o) => o.proof_path ?? null)) : new Map<string, string>();
  const trialCredit = selected && getSettings(session.coach.settings).rules.trial_deduct
    ? (((await (await serverClient()).rpc("trial_fee_credit", { p_lead: selected.id })).data as number | null) ?? 0)
    : 0;
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host") ?? ""}`;
  const openClasses = classes.filter((c) => c.status === "sap-dien-ra" || c.status === "dang-dien-ra").map((c) => ({ id: c.id, label: c.title, price: c.price }));

  const mobileStatus = (LEAD_STATUSES.some((s) => s.value === sp.cot) ? sp.cot : "moi") as LeadStatus;
  const courseTitle = (id: string | null) => courses.find((c) => c.id === id)?.title;
  const memberName = (id: string | null) => {
    const m = members.find((x) => x.user_id === id);
    return m ? (m.display_name ?? (ROLE_LABEL[m.role])) : null;
  };
  const href = (patch: Partial<Search>) => {
    const q = new URLSearchParams();
    const merged = { cot: sp.cot, sale: sp.sale, id: sp.id, xem: sp.xem, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v) q.set(k, v);
    const s = q.toString();
    return `/quan-ly/nhu-cau${s ? `?${s}` : ""}`;
  };
  // Đã chốt: rời bảng khi học viên đã được xếp lớp VÀ đã học (có mặt) ít nhất 1 buổi — lúc đó đã ở mục Học viên.
  const studied = new Set<string>();
  {
    const db = await serverClient();
    const closedIds = leads.filter((l) => l.status === "da-chot").map((l) => l.id);
    if (closedIds.length) {
      const { data: sts } = await db.from("students").select("id, lead_id").eq("coach_id", session.coach.id).in("lead_id", closedIds);
      const stList = (sts ?? []) as { id: string; lead_id: string }[];
      if (stList.length) {
        const ids = stList.map((x) => x.id);
        const [{ data: ens }, { data: att }] = await Promise.all([
          db.from("enrollments").select("student_id").eq("coach_id", session.coach.id).in("student_id", ids).not("class_id", "is", null),
          db.from("attendance").select("student_id").eq("coach_id", session.coach.id).in("student_id", ids).eq("status", "co-mat"),
        ]);
        const placed = new Set(((ens ?? []) as { student_id: string }[]).map((x) => x.student_id));
        const present = new Set(((att ?? []) as { student_id: string }[]).map((x) => x.student_id));
        for (const x of stList) if (placed.has(x.id) && present.has(x.id)) studied.add(x.lead_id);
      }
    }
  }
  const onBoard = (l: (typeof leads)[number]) => l.status !== "da-chot" || !studied.has(l.id);
  const oldClosed = leads.filter((l) => l.status === "da-chot" && !onBoard(l)).length;
  const sortLeads = (s: LeadStatus) =>
    leads.filter((l) => l.status === s && onBoard(l)).sort((a, b) => Number(isOverdue(b)) - Number(isOverdue(a)) || b.created_at.localeCompare(a.created_at));
  const card = (l: (typeof leads)[number]) => (
    <LeadCard key={l.id} lead={l} trial={lastTrial(l.id)} courseTitle={courseTitle(l.course_id)} assignee={memberName(l.assigned_to)} href={href({ id: l.id }) + "#chi-tiet"} selected={l.id === selected?.id} />
  );
  const row = (l: (typeof leads)[number]) => (
    <LeadRow key={l.id} lead={l} trial={lastTrial(l.id)} courseTitle={courseTitle(l.course_id)} assignee={memberName(l.assigned_to)} href={href({ id: l.id }) + "#chi-tiet"} selected={l.id === selected?.id} />
  );
  // Bảng của một trạng thái: tiêu đề (chấm màu, tên, số) + hàng cột + các dòng; trống thì một dòng "Chưa có".
  const table = (s: LeadStatus, extra?: React.ReactNode) => {
    const list = sortLeads(s);
    return (
      <section key={s} className="card overflow-hidden !p-0" aria-label={LEAD_STATUSES.find((x) => x.value === s)!.label}>
        <header className="flex items-center gap-2.5 px-5 py-3.5">
          <i className="size-2.5 flex-none rounded-full" style={{ background: STATUS_DOT[s] }} />
          <h2 className="text-[16px] font-semibold">{LEAD_STATUSES.find((x) => x.value === s)!.label}</h2>
          <span className="pill n num">{list.length}</span>
        </header>
        {list.length === 0 ? (
          <p className="border-t border-[var(--color-line)] px-5 py-3 text-[13.5px] text-faint">Chưa có nhu cầu nào.</p>
        ) : (
          <>
            <div className={`${LEAD_COLS} border-t border-[var(--color-line)] bg-[var(--color-soft)] px-5 py-2 text-[12.5px] font-medium text-faint`}>
              <span>Họ tên</span>
              <span>Điện thoại</span>
              <span>Khoá học</span>
              <span>Giờ rảnh</span>
              <span>Phụ trách</span>
              <span>Học thử / ghi chú</span>
              <span className="text-right">Đã chờ</span>
            </div>
            {list.slice(0, 50).map(row)}
            {list.length > 50 && <p className="border-t border-[var(--color-line)] px-5 py-2.5 text-[13px] text-faint">Đang hiện 50 / {list.length} — lọc theo người phụ trách để xem gọn hơn.</p>}
          </>
        )}
        {extra}
      </section>
    );
  };
  const sideStatuses: LeadStatus[] = ["danh-sach-cho", "khong-thanh"];
  // Danh sách chờ / Không thành: hai nút gọn cạnh bộ lọc, bấm mới mở danh sách (không chiếm chỗ khi trống).
  const sideOpen = (sp.xem === "danh-sach-cho" || sp.xem === "khong-thanh" ? sp.xem : selected && sideStatuses.includes(selected.status) ? selected.status : null) as LeadStatus | null;
  const STATUS_DOT: Record<LeadStatus, string> = {
    moi: "#3b82f6",
    "da-lien-he": "#06b6d4",
    "hen-hoc-thu": "#f59e0b",
    "cho-dong-tien": "#8b5cf6",
    "da-chot": "#22a06b",
    "danh-sach-cho": "#94a3b8",
    "khong-thanh": "#ef4444",
  };

  return (
    <>
      <PageHead icon="inbox" color="pink" title="Nhu cầu & chốt khoá" sub={`${open} đang mở${rate != null ? ` · tỷ lệ chốt ${rate}%` : ""}`}>
        <NewLeadForm courses={courses} openAtStart={Boolean(sp.them)} />
      </PageHead>


      <div className={`mb-3 flex flex-wrap items-center justify-between gap-2 ${selected ? "hide-m" : ""}`}>
        {members.length > 1 ? (
          <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
            <Link href={href({ sale: undefined })} className={`chip ${!sp.sale ? "on" : ""}`}>Tất cả</Link>
            {members.map((m) => (
              <Link key={m.user_id} href={href({ sale: m.user_id })} className={`chip ${sp.sale === m.user_id ? "on" : ""}`}>
                {memberName(m.user_id)}
              </Link>
            ))}
            <Link href={href({ sale: "chua-giao" })} className={`chip ${sp.sale === "chua-giao" ? "on" : ""}`}>Chưa giao</Link>
          </div>
        ) : (
          <span />
        )}
        <div className="hide-m flex gap-2">
          {sideStatuses.map((st) => (
            <Link key={st} href={href({ xem: sideOpen === st ? undefined : st })} scroll={false} className={`chip ${sideOpen === st ? "on" : ""}`}>
              <i className="size-2 rounded-full" style={{ background: STATUS_DOT[st] }} />
              {LEAD_STATUSES.find((x) => x.value === st)!.label} {counts[st]}
            </Link>
          ))}
        </div>
      </div>

      {/* Máy tính: mỗi trạng thái một bảng riêng, rộng cả trang (04/12/2026, chủ sản phẩm — thay 5 cột Kanban hẹp). */}
      <div className="hide-m grid gap-3">
        {BOARD_STATUSES.map((s) =>
          table(
            s,
            s === "da-chot" && oldClosed > 0 ? (
              <Link href="/quan-ly/hoc-vien" className="block border-t border-[var(--color-line)] px-5 py-2.5 text-[13px] text-faint hover:bg-[var(--color-hover)]">
                {oldClosed} người đã vào lớp và đi học · xem ở Học viên ›
              </Link>
            ) : undefined,
          ),
        )}
        {sideOpen && table(sideOpen)}
      </div>

      {/* Điện thoại: nhóm nút trạng thái + danh sách */}
      {!selected && (
        <div className="only-m">
          <div className="seg mb-3">
            {LEAD_STATUSES.map((s) => (
              <Link key={s.value} href={href({ cot: s.value })} className={mobileStatus === s.value ? "on" : ""}>
                {s.label} {counts[s.value]}
              </Link>
            ))}
          </div>
          <div className="lcol">
            {sortLeads(mobileStatus).map(card)}
            {counts[mobileStatus] === 0 && <div className="lempty">Không có nhu cầu nào ở mục này.</div>}
          </div>
        </div>
      )}

      {selected && (
        <LeadDetail
          lead={selected}
          notes={notes}
          members={members}
          courseTitle={courseTitle(selected.course_id)}
          closeHref={href({ id: undefined })}
          classes={openClasses}
          meId={session.userId}
          canConfirm={session.perms.includes("xac-nhan-xep-lop")}
          offers={
            <LeadOffers
              leadId={selected.id}
              offers={offers}
              classes={openClasses}
              isOwner={session.perms.includes("xac-nhan-tien")}
              proofUrls={Object.fromEntries(proofMap)}
              today={vnDate()}
              trialCredit={trialCredit}
              members={members}
              meId={session.userId}
              origin={origin}
              depositPct={getSettings(session.coach.settings).payout.deposit_pct}
              canClose={selected.status !== "da-chot"}
            />
          }
          venues={venues.map((v) => ({ id: v.id, label: v.name }))}
          trials={trials.filter((x) => x.lead_id === selected.id)}
          trialFee={rules.trial_mode === "co-phi" && rules.trial_fee > 0 ? rules.trial_fee : 0}
          studentId={students.find((x) => x.lead_id === selected.id)?.id ?? null}
        />
      )}
      {allLeads.length === 0 && !sp.them && (
        <div className="card mt-3 text-muted">
          Chưa có nhu cầu nào. Khi có người điền form trên trang công khai, nhu cầu sẽ hiện ở cột Mới.
        </div>
      )}
    </>
  );
}
