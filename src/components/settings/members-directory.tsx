"use client";

import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { roleLabel, ROLES, type Role } from "@/lib/permissions";

export type DirRow = { key: string; name: string; sub: string | null; roles: Role[]; self: boolean; waiting: boolean };

const COLOR: Record<Role, string> = {
  chu: "var(--indigo)", "quan-ly": "var(--indigo)", "co-dong": "var(--slate)", coach: "var(--teal)", sale: "var(--pink)", "tro-giang": "var(--cyan)",
};
const PAGE = 25;
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();

/**
 * Danh sách đội ngũ (04/12, chủ sản phẩm: phải dùng được khi có hàng trăm coach / trợ giảng / nhân sự): hàng nút lọc
 * theo vai trò có số người, ô tìm theo tên / email / tên đăng nhập, danh sách gọn mỗi người một hàng, hiện 25 người
 * rồi "Xem thêm". Chỉ xem — tài khoản do Admin NexusZone quản lý trong phần mềm NexusZone Admin.
 */
export function MembersDirectory({ rows }: { rows: DirRow[] }) {
  const [role, setRole] = useState<Role | "all" | "waiting">("all");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);
  const roles = ROLES.map((r) => r.value).filter((r) => rows.some((x) => x.roles.includes(r)));
  const waiting = rows.filter((r) => r.waiting).length;
  const hit = (() => {
    const k = fold(q.trim());
    return rows
      .filter((r) => (role === "all" ? true : role === "waiting" ? r.waiting : r.roles.includes(role)))
      .filter((r) => !k || fold(`${r.name} ${r.sub ?? ""}`).includes(k))
      .sort((a, b) => Number(b.self) - Number(a.self) || a.name.localeCompare(b.name, "vi"));
  })();
  const pick = (r: typeof role) => { setRole(r); setShown(PAGE); };
  const chip = (value: typeof role, label: string, n: number) => (
    <button key={value} type="button" className={`chip ${role === value ? "on" : ""}`} aria-pressed={role === value} onClick={() => pick(value)}>
      {label} <span className="num opacity-70">{n}</span>
    </button>
  );
  return (
    <div className="card min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="h2 mb-0">Thành viên</h2>
        <label className="flex h-11 w-full min-w-0 items-center gap-2 rounded-full bg-[var(--color-soft)] px-4 sm:w-[320px]">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="flex-none text-faint" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <span className="sr-only">Tìm thành viên</span>
          <input value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} placeholder="Tìm tên, email…" maxLength={60} className="h-full w-full min-w-0 bg-transparent text-[14px] outline-none" />
        </label>
      </div>
      <p className="mt-1 text-[13px] text-faint">Chỉ xem. Thêm người, đổi vai trò, gỡ người do Admin NexusZone làm trong phần mềm NexusZone Admin.</p>
      <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1" style={{ scrollbarWidth: "none" }} role="group" aria-label="Lọc theo vai trò">
        {chip("all", "Tất cả", rows.length)}
        {roles.map((r) => chip(r, roleLabel(r), rows.filter((x) => x.roles.includes(r)).length))}
        {waiting > 0 && chip("waiting", "Chờ đăng nhập", waiting)}
      </div>

      <div className="mt-3">
        {hit.length === 0 && <div className="py-8 text-center text-[13px] text-faint">Không có thành viên phù hợp.</div>}
        {hit.slice(0, shown).map((r) => (
          <div key={r.key} className="divide-row flex items-center gap-3 py-2.5">
            <Avatar name={r.name} size={34} style={{ background: COLOR[r.roles[0]] ?? "var(--slate)", color: "#fff" }} />
            <div className="min-w-0 flex-1 md:grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] md:items-center md:gap-4">
              <div className="min-w-0">
                <b className="block truncate text-[14px]">{r.name}{r.self && <span className="font-medium text-faint"> · bạn</span>}</b>
                {r.sub && <span className="block truncate text-[12.5px] text-faint">{r.sub}</span>}
              </div>
              <div className="mt-1 flex flex-wrap gap-1 md:mt-0">
                {[...new Set(r.roles.map(roleLabel))].map((x) => <span key={x} className="pill n">{x}</span>)}
              </div>
            </div>
            <span className="flex flex-none justify-end md:w-[130px]">{r.waiting ? <span className="pill warn">Chờ đăng nhập</span> : <span className="hide-m text-[12.5px] text-good">● Hoạt động</span>}</span>
          </div>
        ))}
      </div>
      {hit.length > shown && (
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="text-[13px] text-faint">Đang hiện {shown} / {hit.length} người</span>
          <button type="button" className="btn" onClick={() => setShown((n) => n + PAGE * 2)}>Xem thêm</button>
        </div>
      )}
    </div>
  );
}
