"use client";

import { useActionState } from "react";
import { useI18n } from "@/i18n/client";
import { updateConsentAction, type KvkkState } from "../gizlilik/actions";

// ============================================================
//  IZIN TERCIHLERI — MADDE 7 (IYS)
//
//  Ticari elektronik ileti icin ACIK RIZA gerekir.
//  Kutular kullanicinin MEVCUT durumunu gosterir; sistem
//  hicbir kutuyu kendiliginden isaretlemez.
// ============================================================

const initial: KvkkState = { status: "idle" };

export function ConsentForm({
  emailConsent,
  smsConsent,
  updatedAt,
}: {
  emailConsent: boolean;
  smsConsent: boolean;
  updatedAt: Date | null;
}) {
  const [state, formAction, pending] = useActionState(
    updateConsentAction,
    initial,
  );
  const { t, intl } = useI18n();

  return (
    <form action={formAction} className="a-card flex flex-col gap-5">
      {state.status === "success" && (
        <p className="notice notice--success" role="status">
          {state.message}
        </p>
      )}

      {state.status === "error" && (
        <p className="notice notice--error" role="alert">
          {state.message}
        </p>
      )}

      <p
        className="text-sm leading-relaxed"
        style={{ color: "var(--c-muted)" }}
      >
        {t.consent.intro}
      </p>

      <div className="flex flex-col gap-4">
        <label className="check" htmlFor="marketingEmailConsent">
          <input
            id="marketingEmailConsent"
            name="marketingEmailConsent"
            type="checkbox"
            className="check__box"
            defaultChecked={emailConsent}
          />
          <span className="check__text">
            <span style={{ color: "var(--c-ink)" }}>{t.fields.email}</span>
            <br />
            {t.authUi.marketingEmail}
          </span>
        </label>

        <label className="check" htmlFor="marketingSmsConsent">
          <input
            id="marketingSmsConsent"
            name="marketingSmsConsent"
            type="checkbox"
            className="check__box"
            defaultChecked={smsConsent}
          />
          <span className="check__text">
            <span style={{ color: "var(--c-ink)" }}>SMS</span>
            <br />
            {t.authUi.marketingSms}
          </span>
        </label>
      </div>

      {/*
        Riza tarihi gosteriliyor: IYS denetiminde
        "ne zaman onay alindi" sorusunun cevabi hem
        kayitta hem kullanicinin gozunde.
      */}
      {updatedAt && (
        <p className="text-xs" style={{ color: "var(--c-muted)" }}>
          {t.consent.lastUpdated}
          {new Date(updatedAt).toLocaleDateString(intl, {
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </p>
      )}

      <div
        className="h-px w-full"
        style={{ background: "var(--c-line)" }}
        aria-hidden="true"
      />

      <p className="text-xs leading-relaxed" style={{ color: "var(--c-muted)" }}>
        {t.consent.transactionalNote}
      </p>

      <button
        type="submit"
        disabled={pending}
        className="c-btn c-btn--solid self-start"
        style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
      >
        {pending ? t.authUi.saving : t.address.save}
      </button>
    </form>
  );
}