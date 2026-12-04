"use client";

import { useState } from "react";
import { saveProfile } from "@/app/quan-ly/cai-dat/actions";
import { SaveAct, SaveBar, SaveError, useSave } from "@/components/form-kit";
import { SectionHead, SettingsShell } from "@/components/settings/shell";
import { Field, SwitchRow } from "@/components/ui-kit";
import type { Coach } from "@/lib/types";

const CONTACTS = [
  ["zalo", "Zalo", "Số điện thoại Zalo hoặc link zalo.me"],
  ["facebook", "Facebook", "https://facebook.com/…"],
  ["tiktok", "TikTok", "https://tiktok.com/@…"],
  ["youtube", "YouTube", "https://youtube.com/@…"],
] as const;

function initial(c: Coach) {
  return {
    contacts: {
      zalo: c.contacts?.zalo ?? "",
      facebook: c.contacts?.facebook ?? "",
      tiktok: c.contacts?.tiktok ?? "",
      youtube: c.contacts?.youtube ?? "",
      phone: c.contacts?.phone ?? "",
      show_phone: Boolean(c.contacts?.show_phone),
    },
    accepting_students: c.accepting_students,
  };
}
type V = ReturnType<typeof initial>;

/**
 * Liên hệ & tuyển sinh (chủ sản phẩm 05/12/2026 — thay trang "Hồ sơ trung tâm" cũ).
 * Trang giới thiệu đã sang academy.nexuszone.vn và hồ sơ từng coach do coach tự viết, nên ở đây chỉ còn
 * liên hệ cho học viên và công tắc nhận học viên. Tên, logo, câu giới thiệu, khu vực do Admin NexusZone sửa.
 */
export function ProfileForm({ coach }: { coach: Coach }) {
  const [v, setV] = useState(() => initial(coach));
  const save = useSave(saveProfile, v);
  const setContact = <K extends keyof V["contacts"]>(k: K, val: V["contacts"][K]) => setV((p) => ({ ...p, contacts: { ...p.contacts, [k]: val } }));

  return (
    <form onSubmit={save.onSubmit} noValidate>
      <SettingsShell on="ho-so" act={<SaveAct save={save} />}>
        <SaveError save={save} />
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="card min-w-0">
            <SectionHead icon="phone" color="teal" title="Liên hệ cho học viên" caption="Hiện ở khu học viên (Trợ giúp), trang thanh toán, trang cảm ơn sau đăng ký và trang hồ sơ coach." />
            <div className="grid gap-3 md:grid-cols-2">
              {CONTACTS.map(([k, label, ph]) => (
                <Field key={k} label={label}>
                  <input className="input" maxLength={200} placeholder={ph} value={v.contacts[k]} onChange={(e) => setContact(k, e.target.value)} />
                </Field>
              ))}
              <Field label="Số điện thoại">
                <input className="input num" inputMode="tel" maxLength={20} value={v.contacts.phone} onChange={(e) => setContact("phone", e.target.value)} />
              </Field>
            </div>
            {save.err("contacts") && <div className="err">{save.err("contacts")}</div>}
            <div className="mt-2">
              <SwitchRow first title="Hiện số điện thoại" sub="Tắt thì học viên chỉ thấy Zalo và mạng xã hội" checked={v.contacts.show_phone} onChange={(b) => setContact("show_phone", b)} />
            </div>
          </div>

          <div className="card min-w-0">
            <SectionHead icon="inbox" color="violet" title="Tuyển sinh" caption="Áp dụng cho form đăng ký học thử ở đây và trên academy.nexuszone.vn." />
            <SwitchRow first title="Đang nhận học viên" sub="Tắt thì form đăng ký học thử ngừng nhận" checked={v.accepting_students} onChange={(b) => setV((p) => ({ ...p, accepting_students: b }))} />
            <p className="mt-2 text-xs text-faint">Tên, logo, câu giới thiệu và khu vực của trung tâm do Admin NexusZone sửa trong phần mềm Admin.</p>
          </div>
        </div>
        <SaveBar save={save} />
      </SettingsShell>
    </form>
  );
}
