import { coachLabel } from "@/lib/portal";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/action-form";
import { getPortal, requireStudent } from "@/lib/student";
import { dayLabel, vnDate, vnTime } from "@/lib/time";
import { redeemLink, studentCheckin } from "../../actions";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Điểm danh", robots: { index: false } };

// Trang mở khi học viên quét mã QR điểm danh của buổi: /hoc-vien/diem-danh/<buổi>?ma=<mã>.
export default async function DiemDanhQrPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ma?: string }> }) {
  const { id } = await params;
  const { ma } = await searchParams;
  const me = await requireStudent();
  const centers = await getPortal();
  const found = centers.flatMap((c) => c.sessions.map((s) => ({ c, s }))).find((x) => x.s.id === id);

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[440px] flex-col justify-center px-4 py-10">
      <div className="card" style={{ padding: 24 }}>
        <h1 className="text-xl font-extrabold">Điểm danh buổi học</h1>
        {!me.nzUserId || centers.length === 0 ? (
          <>
            <p className="mt-1 mb-4 text-muted">Tài khoản chưa gắn với hồ sơ học viên. Nhập mã liên kết trung tâm gửi (NZA-XXXX-XXXX) rồi quét lại mã QR.</p>
            {me.nzUserId && (
              <ActionForm action={redeemLink} className="grid gap-3">
                <input name="code" className="input" required autoComplete="off" autoCapitalize="characters" placeholder="NZA-XXXX-XXXX" aria-label="Mã liên kết" />
                <Submit pendingText="Đang gắn…">Gắn hồ sơ</Submit>
              </ActionForm>
            )}
          </>
        ) : !found ? (
          <p className="mt-2 text-muted">Buổi này không có trong lịch học của bạn (60 ngày gần đây). Nếu bạn học bù hoặc học lớp khác, nhờ coach điểm danh giúp.</p>
        ) : (
          <>
            <div className="mt-3 rounded-[16px] bg-page px-4 py-3">
              <div className="font-bold">{found.s.class_title ?? "Buổi học"}{found.s.seq ? ` · buổi ${found.s.seq}` : ""}</div>
              <div className="text-[14px] text-muted">
                {dayLabel(vnDate(found.s.starts_at))} · {vnTime(found.s.starts_at)}–{vnTime(found.s.ends_at)}
                {found.s.venue_name ? ` · ${found.s.venue_name}` : ""}
              </div>
              <div className="text-[13px] text-faint">{found.c.center_name}{found.s.teacher_name ? ` · ${coachLabel(found.s.teacher_name)}` : ""}</div>
            </div>
            {found.s.attendance === "co-mat" ? (
              <p className="mt-4 rounded-[14px] bg-goodbg px-4 py-3 text-center font-semibold text-good" role="status">Bạn đã được điểm danh có mặt buổi này.</p>
            ) : !ma ? (
              <p className="mt-4 text-[13px] text-warn">Thiếu mã điểm danh. Bạn quét lại mã QR coach đang mở nhé.</p>
            ) : (
              <ActionForm action={studentCheckin} className="mt-4 grid gap-2">
                <input type="hidden" name="session_id" value={id} />
                <input type="hidden" name="code" value={ma} />
                <Submit className="btn primary" pendingText="Đang điểm danh…">Tôi có mặt</Submit>
              </ActionForm>
            )}
          </>
        )}
        <Link href="/hoc-vien" className="mt-4 block text-center text-[13px] font-semibold text-navy">Về khu học viên ›</Link>
      </div>
    </main>
  );
}
