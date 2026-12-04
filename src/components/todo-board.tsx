import Link from "next/link";
import { Tile } from "@/components/icon";
import type { TodoGroup } from "@/lib/todo";

const SHOW = 3;

function Row({ it }: { it: TodoGroup["items"][number] }) {
  return (
    <Link href={it.href} className="divide-row flex items-center justify-between gap-3 py-2 text-[14px]">
      <b className="min-w-0 truncate font-medium">{it.title}</b>
      <span className="flex-none text-[13px] text-faint">{it.sub} ›</span>
    </Link>
  );
}

/**
 * Cần xử lý trên trang Tổng quan (04/12/2026, chủ sản phẩm: gộp "Hôm nay" và "Cần xử lý" thành một trang).
 * Mỗi nhóm việc hiện 3 dòng đầu, bấm "Xem thêm" để mở hết; nhóm không còn việc thì ẩn.
 */
export function TodoBoard({ groups }: { groups: TodoGroup[] }) {
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  return (
    <section className="card" id="can-xu-ly">
      <div className="h2 !mb-1">
        <span>
          Cần xử lý
          <span className="sub mt-0.5 block font-normal">{total ? `${total} việc đang chờ · bấm một dòng để mở đúng chỗ cần làm` : "Không còn việc tồn"}</span>
        </span>
        {total > 0 && <span className="pill warn">{total}</span>}
      </div>
      {total > 0 && (
        <div className="grid gap-x-8 md:grid-cols-2">
          {groups.map((g) => (
            <div key={g.key} className="border-t border-[var(--color-line)] pb-1 pt-3">
              <div className="mb-1 flex items-center gap-2.5">
                <Tile icon={g.icon} color={g.color} />
                <b className="min-w-0 flex-1 truncate font-semibold">{g.title}</b>
                <span className="num text-[13px] text-faint">{g.items.length}</span>
              </div>
              {g.items.slice(0, SHOW).map((it) => (
                <Row key={it.id} it={it} />
              ))}
              {g.items.length > SHOW && (
                <details className="group">
                  <summary className="cursor-pointer list-none py-2 text-[13px] font-semibold text-[var(--color-navy)] group-open:hidden">Xem thêm {g.items.length - SHOW} việc</summary>
                  {g.items.slice(SHOW).map((it) => (
                    <Row key={it.id} it={it} />
                  ))}
                </details>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
