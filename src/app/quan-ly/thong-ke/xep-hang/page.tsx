import Link from "next/link";
import { PageHead } from "@/components/admin-shell";
import { RankCards } from "@/components/rank-cards";
import { requirePerm } from "@/lib/auth";
import { shiftMonth } from "@/lib/money";
import { monthRankings } from "@/lib/rankings";
import { vnDate } from "@/lib/time";

export const metadata = { title: "Bảng xếp hạng" };

/** Bảng xếp hạng theo tháng: toàn bộ HLV (khoá đứng lớp, buổi), khoá học (số lớp) và HLV được yêu thích (sao học viên chấm). */
export default async function XepHangPage({ searchParams }: { searchParams: Promise<{ thang?: string }> }) {
  const session = await requirePerm("thong-ke");
  const Z = session.base;
  const sp = await searchParams;
  const now = vnDate().slice(0, 7);
  const month = /^\d{4}-\d{2}$/.test(sp.thang ?? "") && sp.thang! <= now ? sp.thang! : now;
  const ranks = await monthRankings(session, month);
  return (
    <>
      <PageHead icon="chart" color="amber" title="Bảng xếp hạng" sub={`Tháng ${Number(month.slice(5))}/${month.slice(0, 4)} · không tính buổi huỷ và học thử`} />
      <div className="mb-4 flex items-center gap-2">
        <Link href={`${Z}/thong-ke/xep-hang?thang=${shiftMonth(month, -1)}`} className="btn sm" aria-label="Tháng trước">
          ‹
        </Link>
        <Link href={`${Z}/thong-ke/xep-hang`} className="btn sm">
          Tháng này
        </Link>
        {month < now && (
          <Link href={`${Z}/thong-ke/xep-hang?thang=${shiftMonth(month, 1)}`} className="btn sm" aria-label="Tháng sau">
            ›
          </Link>
        )}
      </div>
      <section className="card !p-0">
        <RankCards {...ranks} />
      </section>
    </>
  );
}
