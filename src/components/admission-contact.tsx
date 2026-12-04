"use client";

import { useState } from "react";
import { saveProfile } from "@/app/quan-ly/cai-dat/actions";
import { SaveAct, SaveError, useSave } from "@/components/form-kit";
import { Field, SwitchRow } from "@/components/ui-kit";
import type { Coach } from "@/lib/types";

/**
 * Nhận đăng ký (05/12/2026, chủ sản phẩm: không cần trang "Hồ sơ trung tâm" riêng).
 * Hai thứ còn dùng của hồ sơ trung tâm đặt ngay ở Lịch tuyển sinh:
 * - Đang nhận học viên: form đăng ký học thử ở đây và trên academy.nexuszone.vn, nhãn trên thẻ coach của Academy.
 * - Zalo + hotline: nút Zalo ở trang hồ sơ coach, trang thanh toán, trang cảm ơn; hotline điền sẵn vào lịch tuyển sinh.
 */
export function AdmissionContact({ coach }: { coach: Coach }) {
  const [v, setV] = useState(() => ({
    contacts: { ...(coach.contacts ?? {}), zalo: coach.contacts?.zalo ?? "", phone: coach.contacts?.phone ?? "" },
    accepting_students: coach.accepting_students,
  }));
  const save = useSave(saveProfile, v);
  const setContact = (k: "zalo" | "phone", val: string) => setV((p) => ({ ...p, contacts: { ...p.contacts, [k]: val } }));

  return (
    <form onSubmit={save.onSubmit} noValidate className="card mb-4">
      <SaveError save={save} />
      <div className="grid items-end gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <SwitchRow
          first
          title="Đang nhận học viên"
          sub="Tắt thì form đăng ký học thử (ở đây và trang Academy) ngừng nhận"
          checked={v.accepting_students}
          onChange={(b) => setV((p) => ({ ...p, accepting_students: b }))}
        />
        <Field label="Zalo liên hệ" hint="Nút Zalo cho học viên">
          <input className="input" maxLength={200} placeholder="Số Zalo hoặc link zalo.me" value={v.contacts.zalo} onChange={(e) => setContact("zalo", e.target.value)} />
        </Field>
        <Field label="Hotline" hint="Điền sẵn vào lịch mới">
          <input className="input num" inputMode="tel" maxLength={20} value={v.contacts.phone} onChange={(e) => setContact("phone", e.target.value)} />
        </Field>
        <div className="flex items-center justify-end gap-2 md:pb-[22px]">
          <SaveAct save={save} />
        </div>
      </div>
      {save.err("contacts") && <div className="err">{save.err("contacts")}</div>}
    </form>
  );
}
