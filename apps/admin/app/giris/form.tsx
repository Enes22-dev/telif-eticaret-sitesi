"use client";

import { useActionState } from "react";
import { adminLoginAction, type AdminAuthState } from "./actions";
import { TurnstileWidget } from "@/components/turnstile-widget";

// ============================================================
//  YONETIM GIRISI
//
//  MADDE 8 — Musteri girisinden FARKLI:
//    - "Beni hatirla" YOK (oturum 8 saat)
//    - Kayit baglantisi YOK (hesaplar elle acilir)
//    - Sifremi unuttum YOK (sifirlama sistem
//      yoneticisinden istenir)
//
//  MADDE 3 — Tek tip hata mesaji. Sifre dogru olsa bile
//  kullanici admin degilse ayni metin doner; hangi
//  hesaplarin yonetici oldugu ogrenilmesin.
// ============================================================

const initial: AdminAuthState = { status: "idle" };

export function AdminLoginForm() {
  const [state, formAction, pending] = useActionState(
    adminLoginAction,
    initial,
  );

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="text-center">
          <span className="wordmark text-base">TELIF_ETICARET</span>
          <p
            className="mt-1.5 text-[0.625rem] uppercase tracking-[0.18em]"
            style={{ color: "var(--color-faint)" }}
          >
            Yönetim Paneli
          </p>
        </div>

        <form
          action={formAction}
          noValidate
          className="mt-8 flex flex-col gap-4"
        >
          {state.status === "error" && (
            <p className="notice notice--error" role="alert">
              {state.message}
            </p>
          )}

          <div className="field">
            <label className="label" htmlFor="email">
              E-posta
            </label>
            <input
              id="email"
              name="email"
              type="email"
              className="input"
              autoComplete="username"
              maxLength={254}
              autoFocus
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="password">
              Şifre
            </label>
            <input
              id="password"
              name="password"
              type="password"
              className="input"
              autoComplete="current-password"
              maxLength={128}
            />
          </div>

          {/*
            TURNSTILE YUVASI
            Widget buraya gelecek ve "cf-turnstile-response"
            adinda gizli bir input uretecek.

            MADDE 16.4 — Widget'in gorunmesi koruma SAGLAMAZ;
            asil dogrulama sunucuda yapiliyor.
          */}
          <TurnstileWidget />

          <button
            type="submit"
            disabled={pending}
            className="btn btn--gold mt-2 w-full py-2.5!"
          >
            {pending ? "Giriş yapılıyor" : "Giriş yap"}
          </button>
        </form>

        <p
          className="mt-6 text-center text-[0.6875rem] leading-relaxed"
          style={{ color: "var(--color-faint)" }}
        >
          Yönetim hesapları sistem yöneticisi tarafından açılır.
          <br />
          Erişim sorunu için sistem yöneticinize başvurun.
        </p>
      </div>
    </div>
  );
}