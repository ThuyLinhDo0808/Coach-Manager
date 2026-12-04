"use client";
import { SPORTS } from "@/lib/sports";

import Link from "next/link";
import { useState } from "react";
import { deleteTeamProfile, saveTeamProfile } from "@/app/quan-ly/cai-dat/actions";
import { ConfirmButton, SaveBar, SaveError, useSave } from "@/components/form-kit";
import { ImageUpload, RichEditor } from "@/components/settings/media";
import { MilestonesEditor, StrengthsEditor } from "@/components/settings/profile-editors";
import { SectionHead } from "@/components/settings/shell";
import { Field, LinesEditor, SegPick, SwitchRow } from "@/components/ui-kit";
import { ageFromBirthYear } from "@/lib/format";
import type { TeamProfile } from "@/lib/types";

const GENDERS = [
  { value: "nam", label: "Nam" },
  { value: "nu", label: "Nữ" },
  { value: "", label: "Không hiện" },
] as const;

const STATS = [
  ["stat_hours", "Giờ dạy"],
  ["stat_students", "Học viên"],
  ["stat_courses", "Khoá đã dạy"],
  ["stat_years", "Năm kinh nghiệm"],
] as const;

function initial(t: TeamProfile | null, nextSort: number) {
  return {
    id: t?.id ?? "",
    user_id: t?.user_id ?? "",
    display_name: t?.display_name ?? "",
    title: t?.title ?? "Coach",
    tagline: t?.tagline ?? "",
    bio: t?.bio ?? "",
    avatar_url: t?.avatar_url ?? "",
    birth_year: t?.birth_year ? String(t.birth_year) : "",
    show_age: t?.show_age ?? true,
    gender: (t?.gender === "nam" || t?.gender === "nu" ? t.gender : "") as "nam" | "nu" | "",
    area: t?.area ?? "",
    dupr: t?.dupr != null ? String(Number(t.dupr)) : "",
    stat_hours: t?.stat_hours ?? "",
    stat_students: t?.stat_students ?? "",
    stat_courses: t?.stat_courses ?? "",
    stat_years: t?.stat_years ?? "",
    teaching_style: [...(t?.teaching_style ?? [])],
    strengths: (t?.strengths ?? []).map((s) => ({ title: s.title ?? "", text: s.text ?? "" })),
    experience: (t?.experience ?? []).map((e) => ({ year: e.year ?? "", title: e.title ?? "", detail: e.detail ?? "" })),
    sports: t?.sports?.length ? [...t.sports] : ["pickleball"],
    is_head: t?.is_head ?? false,
    is_public: t?.is_public ?? true,
    sort: String(t?.sort ?? nextSort),
  };
}
type V = ReturnType<typeof initial>;

/** Thêm / sửa hồ sơ công khai một coach của trung tâm. */
export function TeamProfileForm({ profile, members, nextSort }: { profile: TeamProfile | null; members: { user_id: string; name: string }[]; nextSort: number }) {
  const [v, setV] = useState(() => initial(profile, nextSort));
  const save = useSave(saveTeamProfile, v);
  const set = <K extends keyof V>(k: K, val: V[K]) => setV((p) => ({ ...p, [k]: val }));
  const txt = (k: "display_name" | "title" | "tagline" | "area" | "birth_year" | "dupr" | "sort" | (typeof STATS)[number][0]) => ({
    value: v[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(k, e.target.value),
  });
  const year = Number(v.birth_year);
  const age = ageFromBirthYear(Number.isInteger(year) ? year : null);

  return (
    <div className="grid gap-4" id="form-coach">
      <form onSubmit={save.onSubmit} noValidate className="grid gap-4">
        <SaveError save={save} />
        <section className="card">
          <SectionHead icon="users" color="teal" title={profile ? `Sửa hồ sơ ${profile.display_name}` : "Thêm coach lên web"} caption="Hiện ở tab Đội ngũ và trang hồ sơ riêng của coach." />
          <div className="mb-4">
            <ImageUpload kind="avatar" shape="round" label="Ảnh đại diện" hint="Ảnh vuông, rõ mặt." value={v.avatar_url} onChange={(u) => set("avatar_url", u)} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Tên hiển thị" error={save.err("display_name")}>
              <input className="input" maxLength={60} placeholder="Ví dụ: Coach Trung Muối" {...txt("display_name")} />
            </Field>
            <Field label="Chức danh" error={save.err("title")}>
              <input className="input" maxLength={40} placeholder="Coach trưởng, Coach, Trợ giảng…" {...txt("title")} />
            </Field>
            <Field label="Câu giới thiệu ngắn" className="md:col-span-2" error={save.err("tagline")}>
              <input className="input" maxLength={160} placeholder="Ví dụ: Chuyên lớp nền tảng cho người mới" {...txt("tagline")} />
            </Field>
            <Field label="Năm sinh" hint={age ? `${age} tuổi` : undefined} error={save.err("birth_year")}>
              <input className="input num" inputMode="numeric" maxLength={4} {...txt("birth_year")} />
            </Field>
            <div className="field">
              <span className="label">Giới tính</span>
              <SegPick label="Giới tính" options={GENDERS} value={v.gender} onChange={(g) => set("gender", g)} full />
            </div>
            <Field label="Khu vực dạy" error={save.err("area")}>
              <input className="input" maxLength={80} placeholder="Ví dụ: Cầu Giấy, Hà Nội" {...txt("area")} />
            </Field>
            <Field label="Tài khoản trong đội (không bắt buộc)" error={save.err("user_id")}>
              <select className="input" value={v.user_id} onChange={(e) => set("user_id", e.target.value)}>
                <option value="">Không gắn tài khoản</option>
                {members.map((m) => <option key={m.user_id} value={m.user_id}>{m.name}</option>)}
              </select>
            </Field>
            <Field label="Thứ tự hiện" error={save.err("sort")}>
              <input className="input num" inputMode="numeric" maxLength={3} {...txt("sort")} />
            </Field>
          </div>
          <div className="field mt-3.5">
            <span className="label">Môn dạy <span className="font-normal text-faint">· hồ sơ hiện ở khu các môn này trên trang Academy</span></span>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Môn dạy">
              {SPORTS.map((x) => {
                const on = v.sports.includes(x.key);
                return (
                  <button
                    key={x.key}
                    type="button"
                    aria-pressed={on}
                    className={`chip ${on ? "on" : ""}`}
                    onClick={() => set("sports", on ? (v.sports.length > 1 ? v.sports.filter((k) => k !== x.key) : v.sports) : [...v.sports, x.key])}
                  >
                    {x.label}
                  </button>
                );
              })}
            </div>
            {save.err("sports") && <span className="err">{save.err("sports")}</span>}
          </div>
          <div className="mt-2">
            <SwitchRow first title="Coach trưởng" sub="Đại diện của trung tâm: hiện nổi bật ở cột trái và tab Giới thiệu. Mỗi trung tâm một người." checked={v.is_head} onChange={(b) => set("is_head", b)} />
            <SwitchRow title="Hiện trên trang công khai" sub="Tắt thì hồ sơ vẫn giữ nhưng khách không thấy" checked={v.is_public} onChange={(b) => set("is_public", b)} />
            <SwitchRow title="Hiện tuổi" checked={v.show_age} onChange={(b) => set("show_age", b)} />
          </div>
        </section>

        <section className="card">
          <SectionHead icon="pen" color="indigo" title="Giới thiệu và phong cách" caption="Có thể in đậm, in nghiêng, gạch đầu dòng và chèn ảnh." />
          <RichEditor label="Giới thiệu" value={v.bio} onChange={(b) => set("bio", b)} maxLength={8000} />
          {save.err("bio") && <span className="err">{save.err("bio")}</span>}
          <div className="field mt-3.5">
            <span className="label">Phong cách giảng dạy</span>
            <LinesEditor label="Phong cách" items={v.teaching_style} onChange={(a) => set("teaching_style", a)} addLabel="Thêm ý" placeholder="Ví dụ: Sửa từng động tác qua video quay tại sân" />
          </div>
          <div className="field mt-3.5">
            <span className="label">Điểm mạnh</span>
            <StrengthsEditor items={v.strengths} onChange={(a) => set("strengths", a)} error={save.err("strengths")} />
          </div>
        </section>

        <section className="card">
          <h2 className="h2">
            Kinh nghiệm
            <button type="button" className="btn sm ghost" onClick={() => set("experience", [{ year: String(new Date().getFullYear()), title: "", detail: "" }, ...v.experience])}>
              + Thêm mốc
            </button>
          </h2>
          <MilestonesEditor items={v.experience} onChange={(a) => set("experience", a)} error={save.err("experience")} />
          <h3 className="h3 mt-4">Số liệu nổi bật</h3>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {STATS.map(([k, label]) => (
              <Field key={k} label={label} error={save.err(k)}>
                <input className="input" maxLength={20} placeholder="Ví dụ ~1000" {...txt(k)} />
              </Field>
            ))}
          </div>
        </section>

        <SaveBar save={save} label={profile ? "Lưu hồ sơ" : "Thêm coach"}>
          {profile && (
            <Link href="/quan-ly/doi-ngu/ho-so" className="btn ghost" scroll={false}>
              Đóng
            </Link>
          )}
        </SaveBar>
      </form>
      {profile && (
        <form action={deleteTeamProfile} className="card flex flex-wrap items-center justify-between gap-2">
          <input type="hidden" name="id" value={profile.id} />
          <span className="text-[13px] text-faint">Xoá hồ sơ khỏi web (không xoá tài khoản hay dữ liệu dạy học).</span>
          <ConfirmButton message={`Xoá hồ sơ ${profile.display_name} khỏi web?`}>Xoá hồ sơ</ConfirmButton>
        </form>
      )}
    </div>
  );
}
