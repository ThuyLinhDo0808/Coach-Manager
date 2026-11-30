"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { removeMember, saveMember, savePermissions, staffChanged, staffSession } from "@/app/quan-ly/cai-dat/actions";
import { ConfirmButton, SaveBar, useSave } from "@/components/form-kit";
import { RolePicker } from "@/components/settings/role-picker";
import { Field, Notice, RadioCard, Switch } from "@/components/ui-kit";
import { ROLES, permsFor, type Role } from "@/lib/permissions";
import type { LeadAssignSettings, PermissionsSettings } from "@/lib/settings";
import type { MemberRow } from "@/lib/settings-types";
import { ROLE_LABEL } from "@/lib/types";

const BASE = "/quan-ly/cai-dat/thanh-vien";

export function MemberForm({ member, isSelf, apiUrl }: { member: MemberRow; isSelf: boolean; apiUrl: string }) {
  const [v, setV] = useState({ user_id: member.user_id, display_name: member.display_name ?? "", roles: member.roles });
  const save = useSave(saveMember, v);
  const name = member.display_name ?? member.email ?? ROLE_LABEL[member.role];
  return (
    <div className="card" id="sua">
      <form onSubmit={save.onSubmit} noValidate>
        <h2 className="h2">
          <span className="min-w-0 truncate">Sửa thành viên: {name}</span>
        </h2>
        <div className="grid gap-3.5 md:grid-cols-2">
          <Field label="Tên hiển thị" error={save.err("display_name")}>
            <input className="input" maxLength={60} value={v.display_name} onChange={(e) => setV({ ...v, display_name: e.target.value })} />
          </Field>
          <div className="field md:col-span-2">
            <span className="label">Vai trò (chọn nhiều)</span>
            <RolePicker value={v.roles} onChange={(roles) => setV({ ...v, roles })} locked={isSelf ? ["chu"] : []} />
            {isSelf && <span className="text-xs text-faint">Bạn không tự bỏ vai trò Team Leader của mình.</span>}
            {save.err("roles") && <span className="err">{save.err("roles")}</span>}
          </div>
        </div>
        <div className="mt-3.5">
          <SaveBar save={save}>
            <Link href={BASE} scroll={false} className="btn ghost">
              Đóng
            </Link>
          </SaveBar>
        </div>
      </form>
      {!isSelf && !member.roles.includes("chu") && member.nz_user_id && (
        <div className="divide-row mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-3.5">
          <span className="min-w-0 text-[13px] text-faint">{removeNote(member.created_by_academy)}</span>
          <StaffRemoveButton apiUrl={apiUrl} nzUserId={member.nz_user_id} name={name} created={member.created_by_academy} />
        </div>
      )}
      {!isSelf && !member.nz_user_id && (
        <form action={removeMember} className="divide-row mt-3.5 flex flex-wrap items-center justify-between gap-2 pt-3.5">
          <input type="hidden" name="user_id" value={member.user_id} />
          <span className="min-w-0 text-[13px] text-faint">Gỡ khỏi đội: người này không vào khu làm việc được nữa.</span>
          <ConfirmButton message={`Gỡ ${name} khỏi đội?`}>Gỡ khỏi đội</ConfirmButton>
        </form>
      )}
    </div>
  );
}

const removeNote = (created?: boolean) =>
  created
    ? "Gỡ khỏi đội: mất quyền vào khu làm việc ngay; tài khoản NexusZone do trung tâm tạo cho người này bị xoá (hoặc khoá)."
    : "Gỡ khỏi đội: mất quyền vào khu làm việc ngay; tài khoản NexusZone của họ vẫn giữ.";

type StaffAnswer = { error?: string; code?: string; account?: string; email_sent?: boolean; username?: string };

/** Gọi máy chủ NexusZone với phiên đăng nhập của Team Leader (trang Thành viên). */
async function callStaff(apiUrl: string, method: "POST" | "DELETE", path: string, body?: Record<string, unknown>): Promise<{ ok: boolean; data: StaffAnswer }> {
  const s = await staffSession();
  if (!s) return { ok: false, data: { error: "Phiên đăng nhập đã hết, bạn tải lại trang." } };
  const url = new URL(`${apiUrl}/api/public/academy-staff${path}`);
  if (method === "DELETE") url.searchParams.set("coach_id", s.coachId);
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json", "X-Academy-Token": s.token },
      body: body ? JSON.stringify({ ...body, coach_id: s.coachId }) : undefined,
    });
    const data = (await res.json().catch(() => ({}))) as StaffAnswer;
    return { ok: res.ok, data };
  } catch {
    return { ok: false, data: { error: "Không kết nối được NexusZone. Bạn kiểm tra mạng rồi thử lại." } };
  }
}

/** Gỡ thành viên / huỷ lời mời theo tài khoản NexusZone. */
export function StaffRemoveButton({ apiUrl, nzUserId, name, created, label = "Gỡ khỏi đội" }: { apiUrl: string; nzUserId: string; name: string; created?: boolean; label?: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  async function remove() {
    const extra = created ? " Tài khoản NexusZone do trung tâm tạo cho người này sẽ bị xoá." : "";
    if (!window.confirm(`Gỡ ${name} khỏi đội?${extra}`)) return;
    setPending(true);
    const r = await callStaff(apiUrl, "DELETE", `/${nzUserId}`);
    setPending(false);
    if (!r.ok) return window.alert(r.data.error || "Chưa gỡ được, bạn thử lại.");
    await staffChanged();
    router.push(BASE);
    router.refresh();
  }
  return (
    <button type="button" className="btn sm danger" onClick={remove} disabled={pending}>
      {pending ? "Đang gỡ…" : label}
    </button>
  );
}

const GENDERS = [
  ["male", "Nam"],
  ["female", "Nữ"],
  ["other", "Khác"],
] as const;

/**
 * Thêm thành viên: Team Leader tạo tài khoản NexusZone cho người mới (họ đăng nhập bằng tên đăng nhập + mật khẩu này),
 * hoặc thêm tài khoản NexusZone người đó đã có. Đội ngũ không tự đăng ký.
 */
export function StaffForm({ apiUrl }: { apiUrl: string }) {
  const router = useRouter();
  const blank = { full_name: "", username: "", email: "", password: "", gender: "male", login: "", display_name: "", roles: ["coach"] as Role[] };
  const [mode, setMode] = useState<"tao" | "co-san">("tao");
  const [v, setV] = useState(blank);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, setPending] = useState(false);
  const set = (patch: Partial<typeof blank>) => setV((p) => ({ ...p, ...patch }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    if (!v.roles.length) return setMsg({ ok: false, text: "Chọn ít nhất một vai trò." });
    setPending(true);
    setMsg(null);
    const r =
      mode === "tao"
        ? await callStaff(apiUrl, "POST", "", { full_name: v.full_name, username: v.username, email: v.email, password: v.password, gender: v.gender, roles: v.roles })
        : await callStaff(apiUrl, "POST", "/link", { login: v.login, display_name: v.display_name, roles: v.roles });
    setPending(false);
    if (!r.ok) return setMsg({ ok: false, text: r.data.error || "Chưa thêm được, bạn thử lại." });
    setMsg({
      ok: true,
      text:
        mode === "tao"
          ? `Đã tạo tài khoản ${r.data.username ?? v.username}. ${r.data.email_sent === false ? "Chưa gửi được email xác nhận — người này vào NexusZone bấm gửi lại." : "Người này mở email NexusZone để xác nhận"}, rồi đăng nhập web bằng tên đăng nhập + mật khẩu bạn vừa đặt.`
          : `Đã thêm ${r.data.username ?? v.login}. Người này đăng nhập web bằng tài khoản NexusZone của mình là vào khu làm việc.`,
    });
    setV(blank);
    await staffChanged();
    router.refresh();
  }

  return (
    <div className="card" id="moi">
      <form onSubmit={submit} noValidate>
        <h2 className="h2">Thêm thành viên</h2>
        <div className="seg mb-3.5" role="tablist" aria-label="Cách thêm" style={{ display: "inline-flex" }}>
          <button type="button" className={mode === "tao" ? "on" : ""} onClick={() => setMode("tao")} aria-pressed={mode === "tao"}>
            Tạo tài khoản mới
          </button>
          <button type="button" className={mode === "co-san" ? "on" : ""} onClick={() => setMode("co-san")} aria-pressed={mode === "co-san"}>
            Đã có tài khoản NexusZone
          </button>
        </div>
        {mode === "tao" ? (
          <div className="grid gap-3.5 md:grid-cols-2">
            <Field label="Họ tên">
              <input className="input" maxLength={80} autoComplete="off" value={v.full_name} onChange={(e) => set({ full_name: e.target.value })} />
            </Field>
            <Field label="Email (thật, để xác nhận và lấy lại mật khẩu)">
              <input className="input" type="email" inputMode="email" autoComplete="off" maxLength={200} placeholder="ten@email.com" value={v.email} onChange={(e) => set({ email: e.target.value })} />
            </Field>
            <Field label="Tên đăng nhập">
              <input className="input" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={30} placeholder="vd: coach.hung" value={v.username} onChange={(e) => set({ username: e.target.value.toLowerCase() })} />
            </Field>
            <Field label="Mật khẩu (8–72 ký tự)">
              <input className="input" type="text" autoComplete="new-password" maxLength={72} value={v.password} onChange={(e) => set({ password: e.target.value })} />
            </Field>
            <div className="field">
              <span className="label">Giới tính</span>
              <div className="seg self-start" role="radiogroup" aria-label="Giới tính" style={{ display: "inline-flex" }}>
                {GENDERS.map(([g, l]) => (
                  <button key={g} type="button" className={v.gender === g ? "on" : ""} aria-pressed={v.gender === g} onClick={() => set({ gender: g })}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            <Field label="Tên đăng nhập hoặc email NexusZone của người đó">
              <input className="input" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={200} value={v.login} onChange={(e) => set({ login: e.target.value })} />
            </Field>
            <Field label="Tên hiển thị">
              <input className="input" maxLength={60} placeholder="Ví dụ: Hạnh" value={v.display_name} onChange={(e) => set({ display_name: e.target.value })} />
            </Field>
          </div>
        )}
        <div className="field mt-3.5">
          <span className="label">Vai trò (chọn nhiều)</span>
          <RolePicker value={v.roles} onChange={(roles) => set({ roles })} exclude={["chu"]} />
        </div>
        {msg && (
          <div className={`mt-3.5 ${msg.ok ? "rounded-[14px] bg-goodbg px-4 py-3 text-[13px] font-medium text-good" : "err"}`} role={msg.ok ? "status" : "alert"}>
            {msg.text}
          </div>
        )}
        <div className="mt-3.5 flex justify-end">
          <button className="btn primary" disabled={pending}>
            {pending ? "Đang thêm…" : mode === "tao" ? "Tạo tài khoản" : "Thêm vào đội"}
          </button>
        </div>
      </form>
      <p className="mt-2.5 text-xs text-faint">
        Mọi người đăng nhập web bằng tài khoản NexusZone. Tài khoản đội ngũ do Team Leader tạo hoặc thêm ở đây; người không còn
        hợp tác thì bấm Sửa → Gỡ khỏi đội.
      </p>
    </div>
  );
}

const PERM_ROWS: { label: string; perms: string[] }[] = [
  { label: "Tổng quan hôm nay", perms: ["tong-quan"] },
  { label: "Cần xử lý (đăng ký chờ duyệt, buổi chưa điểm danh…)", perms: ["can-xu-ly"] },
  { label: "Lịch của tôi, điểm danh buổi mình dạy", perms: ["lich-cua-toi"] },
  { label: "Lịch trung tâm, lịch rảnh 1-1", perms: ["lich-trung-tam"] },
  { label: "Học viên (coach: chỉ lớp mình)", perms: ["hoc-vien"] },
  { label: "Lớp (coach: chỉ lớp mình); sửa lớp", perms: ["lop", "lop-sua"] },
  { label: "Tuyển sinh: nhu cầu, học thử, chốt khoá", perms: ["tuyen-sinh"] },
  { label: "Xác nhận đã xếp lớp sau khi chốt", perms: ["xac-nhan-xep-lop"] },
  { label: "Phân công lớp (dạy chính, dạy thay)", perms: ["phan-cong"] },
  { label: "Sổ thu chi, công nợ, chia tiền, chi trả", perms: ["tai-chinh"] },
  { label: "Các quỹ, báo cáo lãi / lỗ (xem)", perms: ["quy-xem", "bao-cao"] },
  { label: "Thu nhập / tiền của tôi", perms: ["thu-nhap"] },
  { label: "Phần của tôi (cổ đông)", perms: ["phan-cua-toi"] },
  { label: "Gói buổi, giáo án, đánh giá, thống kê, đội ngũ", perms: ["goi-buoi", "giao-an", "thong-ke", "doi-ngu"] },
  { label: "Cài đặt, tỉ lệ chia & cổ đông, chốt tháng", perms: ["cai-dat", "ti-le"] },
];

export function PermissionsForm({ permissions, leadAssign }: { permissions: PermissionsSettings; leadAssign: LeadAssignSettings }) {
  const [v, setV] = useState({ permissions, lead_assign: leadAssign });
  const save = useSave(savePermissions, v);
  const assign = (patch: Partial<LeadAssignSettings>) => setV((p) => ({ ...p, lead_assign: { ...p.lead_assign, ...patch } }));
  const has = (role: Role, perms: string[]) => perms.some((p) => (permsFor([role]) as string[]).includes(p));
  return (
    <form onSubmit={save.onSubmit} className="grid gap-4" noValidate>
      <div className="card min-w-0">
        <h2 className="h2">Quyền theo vai trò</h2>
        <div className="overflow-x-auto">
          <table className="tbl" style={{ minWidth: 640 }}>
            <thead>
              <tr>
                <th style={{ paddingLeft: 0 }}>Việc được làm</th>
                {ROLES.map((r) => (
                  <th key={r.value} style={{ textAlign: "center" }}>{r.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PERM_ROWS.map((row) => (
                <tr key={row.label}>
                  <td className="font-medium" style={{ paddingLeft: 0 }}>{row.label}</td>
                  {ROLES.map((r) => (
                    <td key={r.value} style={{ textAlign: "center" }} aria-label={`${r.label}: ${has(r.value, row.perms) ? "có" : "không"}`}>
                      {has(r.value, row.perms) ? <span className="text-good">●</span> : <span className="text-[#d2d2d7]">·</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-2.5 text-xs text-faint">
          Một người có nhiều vai trò thì có quyền của tất cả vai trò đó. Quyền được kiểm tra ở cả trang, thao tác và database.
          Trợ giảng không thấy học phí, số điện thoại và ghi chú của học viên.
        </div>
      </div>

      <div className="card min-w-0">
        <h2 className="h2">Chia nhu cầu cho sale</h2>
        <div className="grid gap-2 md:grid-cols-2">
          <RadioCard name="lead_assign" checked={v.lead_assign.mode === "xoay-vong"} onChange={() => assign({ mode: "xoay-vong" })} title="Xoay vòng tự động" sub="Mỗi nhu cầu mới giao lần lượt cho từng sale" />
          <RadioCard name="lead_assign" checked={v.lead_assign.mode === "coach-giao"} onChange={() => assign({ mode: "coach-giao" })} title="Tự giao" sub="Nhu cầu vào cột Mới, chưa giao ai" />
        </div>
        <div className="flex items-center justify-between gap-2.5 px-0.5 py-2">
          <span className="font-medium">Báo khi nhu cầu quá 24 giờ chưa gọi</span>
          <Switch checked={v.lead_assign.alert_24h} onChange={(on) => assign({ alert_24h: on })} label="Báo khi nhu cầu quá 24 giờ chưa gọi" />
        </div>
        <Notice>Hiện mới lưu lựa chọn. Nhu cầu mới vẫn vào cột Mới; xoay vòng tự động chưa chạy. Ai chốt được thì người đó là sale của học viên.</Notice>
      </div>
      <SaveBar save={save} label="Lưu cách chia nhu cầu" />
    </form>
  );
}
