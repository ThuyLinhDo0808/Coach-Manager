"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { finishLogin } from "./actions";

type Turnstile = {
  render: (el: HTMLElement, opts: { sitekey: string; callback: (t: string) => void; "expired-callback": () => void; language?: string }) => string;
  reset: (id?: string) => void;
};
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

/**
 * Ô tên đăng nhập + mật khẩu NexusZone. Trình duyệt gửi thẳng sang máy chủ NexusZone (POST /api/public/auth/academy-login,
 * kèm captcha và mã xác thực 2 lớp nếu tài khoản bật); máy chủ trả mã đăng nhập một lần, web đổi lấy phiên (finishLogin).
 * Mật khẩu không qua máy chủ web này.
 */
export function NzLoginForm({ apiUrl, siteKey, next, forgotUrl }: { apiUrl: string; siteKey: string; next: string | null; forgotUrl: string }) {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [needCode, setNeedCode] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [captcha, setCaptcha] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);

  const mountCaptcha = () => {
    if (!siteKey || !box.current || !window.turnstile || widget.current) return;
    widget.current = window.turnstile.render(box.current, {
      sitekey: siteKey,
      language: "vi",
      callback: setCaptcha,
      "expired-callback": () => setCaptcha(""),
    });
  };
  useEffect(mountCaptcha);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (pending) return;
    setError(null);
    if (!login.trim() || !password) return setError("Bạn nhập tên đăng nhập và mật khẩu nhé.");
    if (siteKey && !captcha) return setError("Bạn xác nhận không phải robot trước nhé.");
    setPending(true);
    try {
      const res = await fetch(`${apiUrl}/api/public/auth/academy-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login: login.trim(), password, captcha_token: captcha || undefined, code: needCode ? code : undefined }),
      });
      const body = (await res.json().catch(() => ({}))) as { token?: string; error?: string; code?: string };
      if (res.ok && body.token) {
        const msg = await finishLogin(body.token, next);
        if (msg) setError(msg);
        return;
      }
      if (body.code === "mfa_required") {
        setNeedCode(true);
        setError(null);
        return;
      }
      setError(body.error || "Chưa đăng nhập được, bạn thử lại.");
      if (body.code === "captcha_failed" || body.code === "invalid_login") {
        setCaptcha("");
        if (widget.current) window.turnstile?.reset(widget.current);
      }
    } catch {
      setError("Không kết nối được NexusZone. Bạn kiểm tra mạng rồi thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3.5" noValidate>
      {siteKey && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onLoad={mountCaptcha} />}
      <div className="field">
        <label htmlFor="login">Tên đăng nhập hoặc email</label>
        <input id="login" className="input" autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={200} value={login} onChange={(e) => setLogin(e.target.value)} disabled={needCode} />
      </div>
      <div className="field">
        <label htmlFor="password">Mật khẩu</label>
        <input id="password" className="input" type="password" autoComplete="current-password" maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} disabled={needCode} />
      </div>
      {needCode && (
        <div className="field">
          <label htmlFor="code">Mã xác thực 2 lớp</label>
          <input id="code" className="input" inputMode="numeric" autoComplete="one-time-code" autoFocus maxLength={20} placeholder="6 số trong ứng dụng xác thực" value={code} onChange={(e) => setCode(e.target.value)} />
        </div>
      )}
      {siteKey && <div ref={box} className="min-h-[65px]" />}
      {error && <div className="err" role="alert">{error}</div>}
      <button className="btn primary" style={{ height: 48 }} disabled={pending}>
        {pending ? "Đang đăng nhập…" : "Đăng nhập"}
      </button>
      <a href={forgotUrl} target="_blank" rel="noopener noreferrer" className="text-center text-[13px] font-semibold text-muted underline underline-offset-2">
        Quên mật khẩu?
      </a>
    </form>
  );
}
