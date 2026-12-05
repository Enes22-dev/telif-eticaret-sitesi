"use client";

import { useActionState, useEffect } from "react";
import { stepUpAction, type SecurityState } from "@/app/[lang]/hesabim/guvenlik/actions";
import { useI18n } from "@/i18n/client";

// ============================================================
//  STEP-UP DOGRULAMA — MADDE 12
//
//  Kritik islemler oncesi sifre YENIDEN sorulur:
//  e-posta degistirme, 2FA kapatma, hesap silme,
//  veri indirme.
//
//  Neden gerekli: oturum calinmis olabilir. Aktif oturum
//  "bu kisi giris yapmis" der, "bu kisi HALA o kisi" demez.
//
//  Dogrulama OTURUMA baglanir (Session.stepUpAt), ayri bir
//  cerezle degil — baska oturuma tasinamaz, oturum iptal
//  edilince otomatik duser, islem bitince tuketilir.
// ============================================================

const initial: SecurityState = { status: "idle" };

export function StepUpPrompt({
  title,
  description,
  onVerified,
  onCancel,
}: {
  title: string;
  description: string;
  onVerified: () => void;
  onCancel: () => void;
}) {
  const [state, formAction, pending] = useActionState(stepUpAction, initial);
  const { t } = useI18n();

  /*
    Basari geri bildirimi EFFECT icinde islenir.

    Render sirasinda onVerified() cagirmak, baska bir
    bilesenin state'ini render fazinda guncellemek demek —
    React bunu reddeder ("Cannot update a component while
    rendering a different component").

    Effect, render bittikten SONRA calisir; guvenli olan bu.
  */
  useEffect(() => {
    if (state.status === "success") onVerified();
  }, [state.status, onVerified]);

  return (
    <div
      className="rounded-sm border p-5"
      style={{
        borderColor: "color-mix(in srgb, var(--c-gold) 45%, transparent)",
        background: "color-mix(in srgb, var(--c-gold) 7%, transparent)",
      }}
    >
      <p className="c-footer__title">{title}</p>

      <p
        className="mt-3 text-sm leading-relaxed"
        style={{ color: "var(--c-muted)" }}
      >
        {description}
      </p>

      <form action={formAction} noValidate className="mt-5 flex flex-col gap-4">
        {state.status === "error" && (
          <p className="notice notice--error" role="alert">
            {state.message}
          </p>
        )}

        <div className="field">
          <label className="field__label" htmlFor="stepup-password">
            {t.security.yourPassword}
          </label>
          <input
            id="stepup-password"
            name="password"
            type="password"
            className="field__input"
            autoComplete="current-password"
            maxLength={128}
            autoFocus
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={pending}
            className="c-btn c-btn--solid"
            style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
          >
            {pending ? t.authUi.verifying : t.authUi.verify}
          </button>

          <button type="button" onClick={onCancel} className="c-btn c-btn--ghost">
            {t.common.cancel}
          </button>
        </div>
      </form>
    </div>
  );
}