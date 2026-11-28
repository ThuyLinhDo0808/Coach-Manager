"use client";

import Link from "next/link";
import { useState } from "react";
import { saveProfile } from "@/app/quan-ly/cai-dat/actions";
import { Avatar } from "@/components/avatar";
import { SaveAct, SaveBar, SaveError, useSave } from "@/components/form-kit";
import { GalleryEditor, ImageUpload, RichEditor } from "@/components/settings/media";
import { MilestonesEditor, StrengthsEditor } from "@/components/settings/profile-editors";
import { SectionHead, SettingsShell } from "@/components/settings/shell";
import { Field, LinesEditor, SwitchRow } from "@/components/ui-kit";
import { statText } from "@/lib/format";
import type { Coach } from "@/lib/types";

const STATS = [
  ["stat_hours", "Giờ dạy", "giờ dạy"],
  ["stat_students", "Học viên", "học viên"],
  ["stat_courses", "Khoá đã dạy", "khoá đã dạy"],
  ["stat_years", "Năm hoạt động", "năm hoạt động"],
] as const;

const CONTACTS = [
  ["zalo", "Zalo", "Số điện thoại Zalo hoặc link zalo.me"],
  ["facebook", "Facebook", "https://facebook.com/…"],
  ["tiktok", "TikTok", "https://tiktok.com/@…"],
  ["youtube", "YouTube", "https://youtube.com/@…"],
] as const;

function initial(c: Coach) {
  return {
    display_name: c.display_name,
    tagline: c.tagline ?? "",
    bio: c.bio ?? "",
    avatar_url: c.avatar_url ?? "",
    cover_url: c.cover_url ?? "",
    bg_url: c.bg_url ?? "",
    gallery: (c.gallery ?? []).map((g) => ({ url: g.url, caption: g.caption ?? "" })),
    birth_year: c.birth_year ? String(c.birth_year) : "",
    show_age: c.show_age,
    gender: (c.gender === "nam" || c.gender === "nu" ? c.gender : "") as "nam" | "nu" | "",
    area: c.area ?? "",
    dupr: c.dupr != null ? String(Number(c.dupr)) : "",
    stat_hours: c.stat_hours ?? "",
    stat_students: c.stat_students ?? "",
    stat_courses: c.stat_courses ?? "",
    stat_years: c.stat_years ?? "",
    teaching_style: [...(c.teaching_style ?? [])],
    strengths: (c.strengths ?? []).map((s) => ({ title: s.title ?? "", text: s.text ?? "" })),
    experience: (c.experience ?? []).map((e) => ({ year: e.year ?? "", title: e.title ?? "", detail: e.detail ?? "" })),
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

export function ProfileForm({ coach }: { coach: Coach }) {
  const [v, setV] = useState(() => initial(coach));
  const save = useSave(saveProfile, v);
  const set = <K extends keyof V>(k: K, val: V[K]) => setV((p) => ({ ...p, [k]: val }));
  const setContact = <K extends keyof V["contacts"]>(k: K, val: V["contacts"][K]) => setV((p) => ({ ...p, contacts: { ...p.contacts, [k]: val } }));
  const txt = (k: "display_name" | "tagline" | "area" | "birth_year" | "dupr" | (typeof STATS)[number][0]) => ({
    value: v[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value),
  });


  return (
    <form onSubmit={save.onSubmit} noValidate>
      <SettingsShell
        on="ho-so"
        act={
          <>
            <Link href="/" target="_blank" className="btn sm glass hide-m">
              Xem trang công khai
            </Link>
            <SaveAct save={save} />
          </>
        }
      >
        <SaveError save={save} />
        <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
          <div className="grid min-w-0 gap-4 *:min-w-0">
            <div className="card">
              <SectionHead icon="users" color="blue" title="Thông tin trung tâm" caption="Hiện trên thẻ trung tâm, thanh đầu trang và tiêu đề tab trình duyệt." />
              <div className="mb-4">
                <ImageUpload kind="avatar" shape="round" label="Logo trung tâm" hint="Ảnh vuông, nền trơn. Ảnh được nén tự động." value={v.avatar_url} onChange={(u) => set("avatar_url", u)} />
                {save.err("avatar_url") && <div className="err mt-1">{save.err("avatar_url")}</div>}
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                <Field label="Tên trung tâm" error={save.err("display_name")}>
                  <input className="input" maxLength={60} {...txt("display_name")} />
                </Field>
                <Field label="Địa chỉ trang">
                  <span className="input flex items-center bg-page text-muted">
                    <span className="text-faint">/</span>
                    <span className="truncate">{coach.slug}</span>
                  </span>
                </Field>
                <Field label="Câu giới thiệu ngắn" className="md:col-span-2" error={save.err("tagline")}>
                  <input className="input" maxLength={120} placeholder="Ví dụ: Trung tâm đào tạo pickleball cho người mới và người muốn nâng trình" {...txt("tagline")} />
                </Field>
                <Field label="Khu vực" error={save.err("area")}>
                  <input className="input" maxLength={80} placeholder="Ví dụ: Cầu Giấy, Hà Nội" {...txt("area")} />
                </Field>
              </div>
            </div>

            <div className="card">
              <SectionHead icon="star" color="amber" title="Trang trí hồ sơ" caption="Ảnh bìa trên đầu trang, ảnh nền và bộ ảnh ở tab Giới thiệu." />
              <div className="grid gap-4 md:grid-cols-2">
                <ImageUpload kind="bia" label="Ảnh bìa" hint="Ảnh ngang, hiện trên dải đầu trang." value={v.cover_url} onChange={(u) => set("cover_url", u)} />
                <ImageUpload kind="nen" label="Ảnh nền trang" hint="Hiện mờ phía sau nội dung." value={v.bg_url} onChange={(u) => set("bg_url", u)} />
              </div>
              {(save.err("cover_url") || save.err("bg_url")) && <div className="err mt-1">{save.err("cover_url") ?? save.err("bg_url")}</div>}
              <div className="divide-row mt-4 pt-4">
                <div className="mb-2.5">
                  <b>Bộ ảnh giới thiệu</b>
                  <p className="text-[13px] text-faint">Ảnh lớp học, sân, học viên… hiện dạng lưới ở tab Giới thiệu. Tối đa 24 ảnh.</p>
                </div>
                <GalleryEditor items={v.gallery} onChange={(g) => set("gallery", g)} />
                {save.err("gallery") && <div className="err mt-1">{save.err("gallery")}</div>}
              </div>
            </div>

            <div className="card">
              <SectionHead icon="pen" color="indigo" title="Giới thiệu trung tâm" caption="Viết như một bài ngắn: có thể in đậm, in nghiêng, gạch đầu dòng và chèn ảnh. Hồ sơ từng coach sửa ở Đội ngũ › Hồ sơ trên web." />
              <RichEditor label="Về trung tâm" value={v.bio} onChange={(b) => set("bio", b)} maxLength={8000} />
              {save.err("bio") && <span className="err">{save.err("bio")}</span>}
              <div className="field mt-3.5">
                <span className="label">Phương pháp đào tạo</span>
                <LinesEditor label="Phương pháp đào tạo" items={v.teaching_style} onChange={(a) => set("teaching_style", a)} addLabel="Thêm ý" placeholder="Ví dụ: Nhóm nhỏ tối đa 4 người, quay video sửa động tác" />
                {save.err("teaching_style") && <span className="err">{save.err("teaching_style")}</span>}
              </div>
              <div className="field mt-3.5">
                <span className="label">Điểm mạnh</span>
                <StrengthsEditor items={v.strengths} onChange={(a) => set("strengths", a)} error={save.err("strengths")} />
              </div>
            </div>

            <div className="card">
              <h2 className="h2">
                Hành trình phát triển
                <button type="button" className="btn sm ghost" onClick={() => set("experience", [{ year: String(new Date().getFullYear()), title: "", detail: "" }, ...v.experience])}>
                  + Thêm mốc
                </button>
              </h2>
              <MilestonesEditor items={v.experience} onChange={(a) => set("experience", a)} error={save.err("experience")} placeholder="Ví dụ: Khai trương cơ sở thứ hai" />

              <h3 className="h3 mt-4">Số liệu nổi bật</h3>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                {STATS.map(([k, label]) => (
                  <Field key={k} label={label} error={save.err(k)}>
                    <input className="input" maxLength={20} placeholder="Ví dụ ~1000" {...txt(k)} />
                  </Field>
                ))}
              </div>
              <p className="mt-2 text-xs text-faint">Nhập tự do, ví dụ “~1000”, “&gt; 100”, “3+”. Hiện đúng như bạn gõ trên thẻ hồ sơ công khai; số thuần sẽ có dấu chấm ngăn cách (1200 → 1.200).</p>
            </div>
          </div>

          <div className="grid min-w-0 gap-4 *:min-w-0">
            <div className="card">
              <h2 className="h2">Liên hệ và hiển thị</h2>
              <div className="grid gap-3">
                {CONTACTS.map(([k, label, ph]) => (
                  <Field key={k} label={label}>
                    <input className="input" style={{ height: 40 }} maxLength={200} placeholder={ph} value={v.contacts[k]} onChange={(e) => setContact(k, e.target.value)} />
                  </Field>
                ))}
                <Field label="Số điện thoại">
                  <input className="input num" style={{ height: 40 }} inputMode="tel" maxLength={20} value={v.contacts.phone} onChange={(e) => setContact("phone", e.target.value)} />
                </Field>
                {save.err("contacts") && <div className="err">{save.err("contacts")}</div>}
              </div>
              <div className="mt-2">
                <SwitchRow first title="Hiện số điện thoại" sub="Tắt thì khách chỉ thấy Zalo và mạng xã hội" checked={v.contacts.show_phone} onChange={(b) => setContact("show_phone", b)} />
                <SwitchRow title="Đang nhận học viên" sub="Tắt thì form đăng ký học thử ngừng nhận" checked={v.accepting_students} onChange={(b) => set("accepting_students", b)} />
              </div>
            </div>

            <div className="card text-center">
              <div className="mb-2.5 text-left text-xs font-semibold text-faint">XEM TRƯỚC THẺ TRUNG TÂM</div>
              <Avatar name={v.display_name || "Trung tâm"} url={v.avatar_url.startsWith("http") ? v.avatar_url : null} size={72} />
              <div className="mt-2 text-lg font-extrabold">{v.display_name || "Tên trung tâm"}</div>
              {v.tagline.trim() && <div className="text-[13px] text-muted">{v.tagline}</div>}
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                {v.area.trim() && <span className="pill n">{v.area}</span>}
                <span className={`pill ${v.accepting_students ? "good" : "n"}`}>{v.accepting_students ? "Đang nhận học viên" : "Tạm ngừng nhận"}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {STATS.map(([k, , unit]) => (
                  <div key={k} className="stat">
                    <div className="v">{statText(v[k])}</div>
                    <div className="l">{unit}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <SaveBar save={save} />
      </SettingsShell>
    </form>
  );
}
