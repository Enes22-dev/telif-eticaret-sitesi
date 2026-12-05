"use client";

import { useActionState, useState } from "react";
import {
  adminVerifyTwoFactorAction,
  adminCancelTwoFactorAction,
  type AdminAuthState,
} from "../giris/actions";

// ============================================================
//  YONETIM 2FA DOGRULAMASI
//
//  MADDE 3 — Yonetici hesaplarinda 2FA ZORUNLU.
//  Bu adim atlanamaz; requireAdmin() 2FA tamamlanmamis
//  oturumu reddeder.
// ============================================================

const initial: AdminAuthState = { status: "idle" };

export function AdminTwoFactorForm() {
  const [state, formAction, pending] = useActionState(
    adminVerifyTwoFactorAction,
    initial,
  );

  // Yedek kod yolu ayri gosteriliyor: iki alan ayni anda
  // acik olursa kullanici hangisini doldurdugunu sasirir.
  const [useBackup, setUseBackup] = useState(false);

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="text-center">
          <span className="wordmark text-base">TELIF_ETICARET</span>
          <p
            className="mt-1.5 text-[0.625rem] uppercase tracking-[0.18em]"
            style={{ color: "var(--color-faint)" }}
          >
            İki Adımlı Doğrulama
          </p>
        </div>

        <p
          className="mt-6 text-center text-xs leading-relaxed"
          style={{ color: "var(--color-dim)" }}
        >
          {useBackup
            ? "Yedek kodlarınızdan birini girin. Her kod yalnızca bir kez kullanılabilir."
            : "Doğrulama uygulamanızdaki 6 haneli kodu girin."}
        </p>

        <form
          action={formAction}
          noValidate
          className="mt-6 flex flex-col gap-4"
        >
          {state.status === "error" && (
            <p className="notice notice--error" role="alert">
              {state.message}
            </p>
          )}

          {useBackup ? (
            <div className="field">
              <label className="label" htmlFor="backupCode">
                Yedek kod
              </label>
              <input
                id="backupCode"
                name="backupCode"
                className="input"
                placeholder="ABCDE-FGHJK"
                autoComplete="one-time-code"
                maxLength={20}
                autoFocus
              />
            </div>
          ) : (
            <div className="field">
              <label className="label" htmlFor="code">
                Doğrulama kodu
              </label>
              <input
                id="code"
                name="code"
                className="code-input"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                autoComplete="one-time-code"
                placeholder="000000"
                autoFocus
              />
            </div>
          )}

          <button
            type="submit"
            disabled={pending}
            className="btn btn--gold w-full py-2.5!"
          >
            {pending ? "Doğrulanıyor" : "Doğrula"}
          </button>
        </form>

        <div className="mt-5 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => setUseBackup((v) => !v)}
            className="link"
          >
            {useBackup
              ? "Doğrulama uygulamasını kullan"
              : "Yedek kod kullan"}
          </button>

          {/* Vazgecme de bir FORM: bekleyen oturum
              sunucuda iptal ediliyor. */}
          <form action={adminCancelTwoFactorAction}>
            <button type="submit" className="link">
              Vazgeç ve çıkış yap
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}