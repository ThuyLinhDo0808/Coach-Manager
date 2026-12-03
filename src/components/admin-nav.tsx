"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { BackButton } from "@/components/back-button";
import { Icon, Tile } from "@/components/icon";
import { activeChild, groupHref, menuFor, menuOf, sectionsOf, type MenuGroup } from "@/lib/menu";
import type { Perm, Zone } from "@/lib/permissions";

function useMenu(perms: Perm[], zone: Zone) {
  const pathname = usePathname();
  const menu = useMemo(() => menuFor((p) => perms.includes(p), menuOf(zone)), [perms, zone]);
  const active = activeChild(pathname, menu);
  return { pathname, menu, active };
}

function Soon({ label }: { label: string }) {
  return (
    <span className="mi" aria-disabled="true" style={{ opacity: 0.5, cursor: "default" }}>
      {label}
      <span className="pill n ml-auto" style={{ fontSize: 10, padding: "0 6px" }}>Sắp có</span>
    </span>
  );
}

/** Menu trái: nhóm theo 3 nhãn; bấm nhóm để mở mục con; nhóm chứa trang đang mở tự mở sẵn. */
export function AdminMenu({ perms, newLeads, zone, chatUnread = 0 }: { perms: Perm[]; newLeads: number; zone: Zone; chatUnread?: number }) {
  const { menu, active } = useMenu(perms, zone);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const isOpen = (g: MenuGroup) => open[g.key] ?? g.key === active?.group.key;

  return (
    <nav aria-label={zone === "coach" ? "Menu coach" : "Menu quản lý"}>
      {sectionsOf(zone).map((s) => {
        const groups = menu.filter((g) => g.section === s.key);
        if (!groups.length) return null;
        return (
          <div key={s.key}>
            <div className="mgroup">{s.label}</div>
            {groups.map((g) => {
              const expanded = isOpen(g);
              const here = g.key === active?.group.key;
              // nhóm chỉ có một trang (ví dụ Tin nhắn): mục to bấm thẳng vào trang, không có mục con
              const only = g.children.length === 1 ? g.children[0] : null;
              if (only?.href)
                return (
                  <Link key={g.key} href={only.href} className={`mi ${here ? "on" : ""}`} aria-current={here ? "page" : undefined}>
                    <Tile icon={g.icon} color={g.color} />
                    <span className="flex-1">{g.label}</span>
                    {g.key === "tin-nhan" && chatUnread > 0 && (
                      <span className="badge" style={{ marginLeft: 0, background: "#e2483d" }} aria-label={`${chatUnread} tin nhắn chưa đọc`}>
                        {chatUnread}
                      </span>
                    )}
                  </Link>
                );
              return (
                <div key={g.key}>
                  <button
                    type="button"
                    className={`mi w-full text-left ${here ? (expanded ? "here" : "on") : ""}`}
                    aria-expanded={expanded}
                    aria-controls={`menu-${g.key}`}
                    onClick={() => setOpen((o) => ({ ...o, [g.key]: !expanded }))}
                  >
                    <Tile icon={g.icon} color={g.color} />
                    <span className="flex-1">{g.label}</span>
                    {g.key === "tuyen-sinh" && newLeads > 0 && <span className="badge" style={{ marginLeft: 0 }}>{newLeads}</span>}
                    <Icon name="chevron" size={14} className={`opacity-50 transition-transform ${expanded ? "rotate-90" : ""}`} />
                  </button>
                  {expanded && (
                    <div id={`menu-${g.key}`} className="msub">
                      {g.children.map((c) =>
                        c.href ? (
                          <Link
                            key={c.label}
                            href={c.href}
                            className={`mi ${active?.child === c ? "on" : ""}`}
                            aria-current={active?.child === c ? "page" : undefined}
                            style={{ padding: "6px 10px", fontSize: 13.5 }}
                          >
                            {c.label}
                          </Link>
                        ) : (
                          <Soon key={c.label} label={c.label} />
                        ),
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}

/** Điện thoại: mục con của nhóm đang mở thành dải tab ngang ở đầu trang. */
export function SubTabs({ perms, zone, always }: { perms: Perm[]; zone: Zone; always?: boolean }) {
  const { active } = useMenu(perms, zone);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = ref.current;
    const on = box?.querySelector<HTMLElement>(".on");
    if (box && on) box.scrollLeft = on.offsetLeft - (box.clientWidth - on.offsetWidth) / 2;
  }, [active?.child]);
  if (!active || active.group.children.length < 2) return null;
  return (
    <div className={`${always ? "" : "only-m "}mb-4 min-w-0`}>
      <nav ref={ref} className="seg" aria-label={`Mục con của ${active.group.label}`} style={{ maxWidth: "100%" }}>
        {active.group.children.map((c) =>
          c.href ? (
            <Link key={c.label} href={c.href} className={active.child === c ? "on" : ""} aria-current={active.child === c ? "page" : undefined}>
              {c.label}
            </Link>
          ) : (
            <span key={c.label} aria-disabled="true" style={{ opacity: 0.55 }}>
              {c.label} · Sắp có
            </span>
          ),
        )}
      </nav>
    </div>
  );
}

/** Thanh tab đáy trên điện thoại: 4 nhóm hay dùng + "Thêm". */
export function AdminTabs({ perms, zone, chatUnread = 0 }: { perms: Perm[]; zone: Zone; chatUnread?: number }) {
  const { pathname, menu, active } = useMenu(perms, zone);
  const pick = ["tong-quan", "tuyen-sinh", "lich", "hoc-vien", "lop", "tai-chinh"];
  const tabs = pick.map((k) => menu.find((g) => g.key === k)).filter((g): g is MenuGroup => Boolean(g)).slice(0, 4);
  const more = `/${zone}/them`;
  const moreOn = pathname.startsWith(more) || !tabs.some((t) => t.key === active?.group.key);
  return (
    <nav className="mtabs" aria-label={zone === "coach" ? "Menu coach" : "Menu quản lý"}>
      {tabs.map((t) => (
        <Link key={t.key} href={groupHref(t)} className={t.key === active?.group.key ? "on" : ""}>
          <Tile icon={t.icon} color={t.color} />
          {t.short ?? t.label}
        </Link>
      ))}
      <Link href={more} className={moreOn ? "on" : ""}>
        <span className="relative">
          <Tile icon="more" color="slate" />
          {chatUnread > 0 && <span className="absolute -top-1 -right-1.5 size-2.5 rounded-full bg-[#e2483d]" aria-label={`${chatUnread} tin nhắn chưa đọc`} />}
        </span>
        Thêm
      </Link>
    </nav>
  );
}

/** Chuyển khu cho người vào được nhiều khu (ví dụ quản lý kiêm coach, coach đang học thêm). */
export function ZoneSwitch({ zones, zone, compact }: { zones: { value: string; label: string; href: string }[]; zone: Zone; compact?: boolean }) {
  if (zones.length < 2) return null;
  return (
    <div className={`seg ${compact ? "" : "mb-3 w-full"}`} role="tablist" aria-label="Chọn khu làm việc" style={compact ? undefined : { display: "flex" }}>
      {zones.map((z) => (
        <Link key={z.value} href={z.href} className={`${compact ? "" : "flex-1 "}text-center ${z.value === zone ? "on" : ""}`} aria-current={z.value === zone ? "page" : undefined}>
          {z.label}
        </Link>
      ))}
    </div>
  );
}

/** Đường dẫn trên thanh trên: nhóm / trang đang mở. */
export function Crumbs({ perms, zone, home }: { perms: Perm[]; zone: Zone; home?: string }) {
  const { active } = useMenu(perms, zone);
  if (!active)
    return (
      <div className="crumbs">
        <BackButton />
        <b>Tài khoản</b>
      </div>
    );
  return (
    <div className="crumbs">
      <BackButton />
      {home && (
        <>
          <Link href={`/${zone}`} className="hide-m truncate hover:text-ink">
            {home}
          </Link>
          <span aria-hidden>/</span>
        </>
      )}
      <Link href={groupHref(active.group)} className="truncate hover:text-ink">
        {active.group.label}
      </Link>
      {active.child.label !== active.group.label && (
        <>
          <span aria-hidden>/</span>
          <b className="truncate">{active.child.label}</b>
        </>
      )}
    </div>
  );
}

/** Thanh biểu tượng hẹp của khu Coach (mẫu Tutelo): mỗi nhóm một nút tròn, nhóm đang mở nền navy. */
export function RailNav({ perms, zone, chatUnread = 0 }: { perms: Perm[]; zone: Zone; chatUnread?: number }) {
  const { pathname, menu, active } = useMenu(perms, zone);
  const more = `/${zone}/them`;
  return (
    <>
      {menu.map((g) => (
        <Link key={g.key} href={groupHref(g)} className={g.key === active?.group.key ? "on" : ""} title={g.label} aria-label={g.label}>
          <Tile icon={g.icon} color={g.color} />
          <span className="rl">{g.label}</span>
          {g.key === "tin-nhan" && chatUnread > 0 && (
            <span className="bellcount" aria-label={`${chatUnread} tin nhắn chưa đọc`}>
              {chatUnread}
            </span>
          )}
        </Link>
      ))}
      <Link href={more} className={`mt-auto ${pathname.startsWith(more) ? "on" : ""}`} title="Tài khoản & đăng xuất" aria-label="Tài khoản & đăng xuất">
        <Tile icon="out" color="slate" />
        <span className="rl">Tài khoản</span>
      </Link>
    </>
  );
}

/** Tiêu đề lớn trên thanh trên của khung Tutelo (khu Coach): tên nhóm đang mở (tên trang nằm ở đầu nội dung). */
export function PanelTitle({ perms, zone }: { perms: Perm[]; zone: Zone }) {
  const { active } = useMenu(perms, zone);
  return (
    <div className="flex min-w-0 items-center gap-3">
      <BackButton />
      <div className="ptitle truncate">{active ? active.group.label : "Tài khoản"}</div>
    </div>
  );
}
