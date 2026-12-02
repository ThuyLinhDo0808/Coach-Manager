"use client";

import { useLocal } from "@/lib/use-local";
import { APPEARANCE_KEY, applyAppearance, DEFAULT_APPEARANCE, PALETTES, type Appearance } from "@/lib/appearance";

function Options<K extends string>({ value, onChange, items, label }: { value: K; onChange: (v: K) => void; items: [K, string, string][]; label: string }) {
  return (
    <div className="optgrid" role="radiogroup" aria-label={label}>
      {items.map(([k, t, s]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} className={`opt ${value === k ? "on" : ""}`} onClick={() => onChange(k)}>
          <b className="font-semibold">{t}</b>
          <small>{s}</small>
        </button>
      ))}
    </div>
  );
}

/** Bảng chỉnh giao diện (mẫu Tutelo "Appearance"): áp ngay, lưu trên trình duyệt này, dùng cho cả ba khu. */
export function AppearancePanel() {
  const [stored, save] = useLocal<Partial<Appearance>>(APPEARANCE_KEY, DEFAULT_APPEARANCE);
  const a: Appearance = { ...DEFAULT_APPEARANCE, ...stored };
  const update = (patch: Partial<Appearance>) => {
    const next = { ...a, ...patch };
    applyAppearance(next);
    save(next);
  };

  return (
    <div className="grid gap-7">
      <section>
        <h3 className="h3">Chế độ</h3>
        <Options
          label="Chế độ sáng tối"
          value={a.theme}
          onChange={(theme) => update({ theme })}
          items={[
            ["sang", "Sáng", "Nền sáng, mặc định"],
            ["toi", "Tối", "Dịu mắt buổi tối"],
            ["may", "Theo máy", "Theo cài đặt thiết bị"],
          ]}
        />
      </section>
      <section>
        <h3 className="h3">Màu chủ đạo</h3>
        <div className="swatches" role="radiogroup" aria-label="Màu chủ đạo">
          {PALETTES.map((p) => (
            <button key={p.key} type="button" role="radio" aria-checked={a.palette === p.key} aria-label={p.label} title={p.label} className={`swatch ${a.palette === p.key ? "on" : ""}`} style={{ background: p.color }} onClick={() => update({ palette: p.key })} />
          ))}
          <label className={`swatch overflow-hidden ${a.palette === "rieng" ? "on" : ""}`} title="Màu riêng" style={{ background: "conic-gradient(#e2483d, #f4bb5c, #b6f03b, #1554c0, #5b2fb3, #e2483d)" }}>
            <span className="sr-only">Màu riêng</span>
            <input type="color" value={a.custom} onChange={(e) => update({ palette: "rieng", custom: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
          </label>
        </div>
        <label className="mt-4 flex items-center gap-3 text-[14px]">
          <input type="checkbox" checked={a.tint} onChange={(e) => update({ tint: e.target.checked })} className="size-5 accent-[var(--color-navy)]" />
          Nền ngả theo màu chủ đạo
        </label>
      </section>
      <section>
        <h3 className="h3">Bo góc</h3>
        <Options
          label="Bo góc"
          value={a.radius}
          onChange={(radius) => update({ radius })}
          items={[
            ["tron", "Tròn", "Mềm mại, mặc định"],
            ["vua", "Vừa", "Gọn gàng hơn"],
            ["vuong", "Vuông", "Sắc nét"],
          ]}
        />
      </section>
      <section>
        <h3 className="h3">Mật độ</h3>
        <Options
          label="Mật độ"
          value={a.density}
          onChange={(density) => update({ density })}
          items={[
            ["thoang", "Thoáng", "Nhiều khoảng trống"],
            ["gon", "Gọn", "Xem được nhiều dòng hơn"],
          ]}
        />
      </section>
      <section>
        <h3 className="h3">Chuyển động</h3>
        <Options
          label="Chuyển động"
          value={a.motion}
          onChange={(motion) => update({ motion })}
          items={[
            ["thuong", "Bình thường", "Hiệu ứng chuyển nhẹ"],
            ["giam", "Giảm", "Tắt hiệu ứng chuyển động"],
          ]}
        />
      </section>
      <div>
        <button type="button" className="btn" onClick={() => update(DEFAULT_APPEARANCE)}>
          Về mặc định
        </button>
        <p className="sub mt-2">Giao diện lưu trên trình duyệt này, áp cho cả khu học viên, khu Coach và khu Quản lý.</p>
      </div>
    </div>
  );
}
