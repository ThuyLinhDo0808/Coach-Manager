"use client";

import { useState } from "react";
import { savePermissions } from "@/app/quan-ly/cai-dat/actions";
import { SaveBar, useSave } from "@/components/form-kit";
import { Notice, RadioCard, Switch } from "@/components/ui-kit";
import { ROLES, permsFor, type Role } from "@/lib/permissions";
import type { LeadAssignSettings, PermissionsSettings } from "@/lib/settings";

const PERM_ROWS: { label: string; perms: string[] }[] = [
  { label: "Tổng quan hôm nay", perms: ["tong-quan"] },
  { label: "Cần xử lý (đăng ký chờ duyệt, buổi chưa điểm danh…)", perms: ["can-xu-ly"] },
  { label: "Tin nhắn với học viên (coach: học viên nhắn riêng mình)", perms: ["tin-nhan"] },
  { label: "Lịch của tôi, điểm danh buổi mình dạy", perms: ["lich-cua-toi"] },
  { label: "Lịch trung tâm, lịch rảnh 1-1", perms: ["lich-trung-tam"] },
  { label: "Học viên (coach: chỉ lớp mình)", perms: ["hoc-vien"] },
  { label: "Lớp (coach: chỉ lớp mình); sửa lớp", perms: ["lop", "lop-sua"] },
  { label: "Tuyển sinh: nhu cầu, học thử, chốt khoá", perms: ["tuyen-sinh"] },
  { label: "Xác nhận đã xếp lớp sau khi chốt", perms: ["xac-nhan-xep-lop"] },
  { label: "Đổi coach dạy chính, dạy thay ở trang khoá học", perms: ["phan-cong"] },
  { label: "Sổ thu chi, công nợ, chia tiền, chi trả", perms: ["tai-chinh"] },
  { label: "Các quỹ, báo cáo lãi / lỗ (xem)", perms: ["quy-xem", "bao-cao"] },
  { label: "Thu nhập / tiền của tôi", perms: ["thu-nhap"] },
  { label: "Phần của tôi (cổ đông)", perms: ["phan-cua-toi"] },
  { label: "Khoá học, giáo án, thư viện, đánh giá, thống kê, đội ngũ", perms: ["goi-buoi", "giao-an", "thong-ke", "doi-ngu"] },
  { label: "Giáo án riêng (coach tự xây cho học viên của mình)", perms: ["giao-an-rieng"] },
  { label: "Cài đặt, chốt tháng", perms: ["cai-dat", "ti-le"] },
];

export function PermissionsForm({ permissions, leadAssign }: { permissions: PermissionsSettings; leadAssign: LeadAssignSettings }) {
  const [v, setV] = useState({ permissions, lead_assign: leadAssign });
  const save = useSave(savePermissions, v);
  const assign = (patch: Partial<LeadAssignSettings>) => setV((p) => ({ ...p, lead_assign: { ...p.lead_assign, ...patch } }));
  const has = (role: Role, perms: string[]) => perms.some((p) => (permsFor([role]) as string[]).includes(p));
  return (
    <form onSubmit={save.onSubmit} className="grid gap-4" noValidate>
      <details className="card min-w-0 group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            <h2 className="h2 mb-0">Quyền theo vai trò</h2>
            <span className="text-[13px] text-faint">Mỗi vai trò được làm gì — bấm để xem bảng</span>
          </span>
          <span className="btn sm flex-none group-open:hidden">Xem</span>
          <span className="btn sm hidden flex-none group-open:inline-flex">Thu gọn</span>
        </summary>
        <div className="mt-3 overflow-x-auto">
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
                      {has(r.value, row.perms) ? <span className="text-good">●</span> : <span className="text-[var(--color-track)]">·</span>}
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
      </details>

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
