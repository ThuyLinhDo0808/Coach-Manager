import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icon";
import { PrintButton } from "@/components/print-button";
import { getProgress } from "@/lib/student";
import { dmy, vnDate } from "@/lib/time";
import { portalContext } from "../../../../_ui/context";

export const metadata = { title: "Chứng nhận" };

/** Chứng nhận hoàn thành khoá (in hoặc lưu PDF từ trình duyệt). */
export default async function Certificate({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { center, coach } = await portalContext();
  if (!center) return null;
  const c = (await getProgress()).flatMap((p) => p.certificates).find((x) => x.enrollment_id === id);
  if (!c) notFound();
  return (
    <>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link href="/hoc-vien/khoa-hoc?xem=chung-nhan" className="btn">
          <Icon name="left" size={15} /> Chứng nhận
        </Link>
        <PrintButton />
      </div>
      <article className="cert big mx-auto max-w-[760px] text-center">
        <span className="kicker">{coach?.display_name ?? center.center_name}</span>
        <h1 className="mt-6 text-[15px] tracking-[0.2em] uppercase opacity-80">Chứng nhận hoàn thành khoá học</h1>
        <div className="mt-6 text-[14px] opacity-75">Trao cho</div>
        <div className="mt-1 text-[38px] leading-tight font-semibold tracking-tight">{center.student.full_name}</div>
        <div className="mt-4 text-[15px] opacity-90">đã hoàn thành <b>{c.class_title}</b>{c.sessions_total ? ` (${c.sessions_total} buổi)` : ""}</div>
        {c.final_dupr != null && <div className="mt-3 inline-block rounded-full bg-white/10 px-4 py-1.5 text-[14px]">DUPR khi hoàn thành: <b>{c.final_dupr}</b></div>}
        {c.final_note && <p className="mx-auto mt-5 max-w-[560px] text-[14px] whitespace-pre-line opacity-85">“{c.final_note}”</p>}
        <div className="mt-8 text-[13px] opacity-70">{c.graduated_at ? `Ngày ${dmy(vnDate(c.graduated_at), true)}` : ""}</div>
      </article>
    </>
  );
}
