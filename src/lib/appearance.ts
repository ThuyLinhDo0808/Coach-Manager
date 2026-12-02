// Giao diện người dùng tự chọn (mẫu Tutelo "Appearance"): lưu trên trình duyệt, áp lên <html> bằng thuộc tính data-*.
export type Appearance = {
  theme: "sang" | "toi" | "may";
  palette: "navy" | "bien" | "rung" | "tim" | "hoang-hon" | "rieng";
  custom: string;
  tint: boolean;
  radius: "tron" | "vua" | "vuong";
  density: "thoang" | "gon";
  motion: "thuong" | "giam";
};

export const APPEARANCE_KEY = "nz-giao-dien";
export const DEFAULT_APPEARANCE: Appearance = { theme: "sang", palette: "navy", custom: "#0b1f3f", tint: false, radius: "tron", density: "thoang", motion: "thuong" };

export const PALETTES: { key: Appearance["palette"]; label: string; color: string }[] = [
  { key: "navy", label: "Navy", color: "#0b1f3f" },
  { key: "bien", label: "Biển", color: "#1554c0" },
  { key: "rung", label: "Rừng", color: "#17603a" },
  { key: "tim", label: "Tím", color: "#5b2fb3" },
  { key: "hoang-hon", label: "Hoàng hôn", color: "#b8431a" },
];

/**
 * Đoạn script chạy trước khi vẽ trang (đặt trong <head>) để không nháy giao diện mặc định. Viết bằng chuỗi để
 * giữ nguyên trong HTML; cùng logic với applyAppearance() bên dưới.
 */
export const APPEARANCE_SCRIPT = `(function(){try{if(localStorage.getItem("nz-menu-rong")==="true")document.documentElement.dataset.rail="mo";}catch(e){}var K=${JSON.stringify(APPEARANCE_KEY)},m=matchMedia("(prefers-color-scheme: dark)");m.addEventListener("change",function(){try{var a=JSON.parse(localStorage.getItem(K)||"null");if(a&&a.theme==="may"){if(m.matches)document.documentElement.dataset.theme="dark";else delete document.documentElement.dataset.theme;}}catch(e){}});try{var a=JSON.parse(localStorage.getItem(K)||"null");if(!a)return;var r=document.documentElement,d=a.theme==="toi"||(a.theme==="may"&&m.matches);if(d)r.dataset.theme="dark";if(a.palette&&a.palette!=="navy"&&a.palette!=="rieng")r.dataset.palette=a.palette;if(a.palette==="rieng"&&/^#[0-9a-f]{6}$/i.test(a.custom))r.style.setProperty("--accent",a.custom);if(a.tint)r.dataset.tint="on";if(a.radius&&a.radius!=="tron")r.dataset.radius=a.radius;if(a.density==="gon")r.dataset.density="gon";if(a.motion==="giam")r.dataset.motion="giam";}catch(e){}})();`;

export function applyAppearance(a: Appearance) {
  const r = document.documentElement;
  const dark = a.theme === "toi" || (a.theme === "may" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  const set = (k: string, v: string | null) => (v ? (r.dataset[k] = v) : delete r.dataset[k]);
  set("theme", dark ? "dark" : null);
  set("palette", a.palette !== "navy" && a.palette !== "rieng" ? a.palette : null);
  if (a.palette === "rieng" && /^#[0-9a-f]{6}$/i.test(a.custom)) r.style.setProperty("--accent", a.custom);
  else r.style.removeProperty("--accent");
  set("tint", a.tint ? "on" : null);
  set("radius", a.radius !== "tron" ? a.radius : null);
  set("density", a.density === "gon" ? "gon" : null);
  set("motion", a.motion === "giam" ? "giam" : null);
}

export function readAppearance(): Appearance {
  try {
    return { ...DEFAULT_APPEARANCE, ...(JSON.parse(localStorage.getItem(APPEARANCE_KEY) ?? "null") ?? {}) };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}
