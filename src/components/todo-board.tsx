import Link from "next/link";
import { Icon, Tile } from "@/components/icon";
import { Popup } from "@/components/popup";
import type { TodoGroup } from "@/lib/todo";

const count = (groups: TodoGroup[]) => groups.reduce((n, g) => n + g.items.length, 0);

/**
 * Nút "việc cần xử lý" cạnh nút Thêm nhu cầu ở trang Tổng quan (04/12/2026, chủ sản phẩm): dạng chuông nhỏ có số việc,
 * bấm mở popup (?viec=1) liệt kê việc theo nhóm.
 */
export function TodoButton({ groups, href }: { groups: TodoGroup[]; href: string }) {
  const n = count(groups);
  const label = n ? `${n} việc cần xử lý` : "Không còn việc cần xử lý";
  return (
    <Link href={href} scroll={false} className="iconbtn relative" title={label} aria-label={label}>
      <Icon name="bell" size={17} />
      {n > 0 && <span className="bellcount">{n > 99 ? "99+" : n}</span>}
    </Link>
  );
}

/** Popup tổng hợp việc cần xử lý: mỗi việc một dòng, nút "Chi tiết" dẫn tới đúng chỗ cần làm. */
export function TodoPopup({ groups, closeHref }: { groups: TodoGroup[]; closeHref: string }) {
  const n = count(groups);
  return (
    <Popup closeHref={closeHref} title="Việc cần xử lý" sub={n ? `${n} việc đang chờ` : "Không còn việc tồn"} width={720}>
      {n === 0 && <p className="sub">Mọi việc đã xong.</p>}
      <div className="grid gap-3">
        {groups.map((g) => (
          <section key={g.key} className="overflow-hidden rounded-[16px] border border-[var(--color-line)]" aria-label={g.title}>
            <header className="flex items-center gap-2.5 bg-[var(--color-soft)] px-4 py-2.5">
              <Tile icon={g.icon} color={g.color} />
              <b className="min-w-0 flex-1 truncate font-semibold">{g.title}</b>
              <span className="pill warn flex-none">{g.items.length} việc</span>
            </header>
            {g.items.map((it) => (
              <div key={it.id} className="flex items-center gap-3 border-t border-[var(--color-line)] px-4 py-2.5">
                <span className="min-w-0 flex-1">
                  <b className="block truncate font-medium">{it.title}</b>
                  {it.sub && <span className="sub block truncate">{it.sub}</span>}
                </span>
                <Link href={it.href} className="btn sm flex-none">
                  Chi tiết
                </Link>
              </div>
            ))}
          </section>
        ))}
      </div>
    </Popup>
  );
}
