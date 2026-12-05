"use client";

import { useCallback, useEffect, useState, useActionState } from "react";
import { requestEmailChangeAction, type SecurityState } from "./actions";
import { StepUpPrompt } from "@/components/account/step-up-prompt";
import { EmailField } from "@/components/email-field";
import { useI18n } from "@/i18n/client";

// ============================================================
//  E-POSTA DEGISTIRME — MADDE 15.3
//
//  Iki katmanli koruma:
//    1. Step-up: sifre yeniden sorulur
//    2. Yeni adrese dogrulama baglantisi gonderilir
//
//  Ayrica ESKI adrese uyari maili gider. Boylece hesabi
//  ele geciren biri e-postayi degistirip sahibi tamamen
//  disarida birakamaz — gercek sahip haberdar olur.
// ============================================================

const initial: SecurityState = { status: "idle" };

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return email;

  const visible = local.slice(0, 2);
  return `${visible}${"•".repeat(Math.max(3, local.length - 2))}@${domain}`;
}

export function EmailSection({ currentEmail }: { currentEmail: string }) {
  const { t } = useI18n();
  const s = t.security;
  const [stage, setStage] = useState<"idle" | "stepup" | "form">("idle");

  const [state, formAction, pending] = useActionState(
    requestEmailChangeAction,
    initial,
  );

  // Sunucu step-up isterse o ekrana gecilir.
  useEffect(() => {
    if (state.status === "error" && state.needsStepUp) {
      const timer = setTimeout(() => setStage("stepup"), 0);
      return () => clearTimeout(timer);
    }
  }, [state]);

  const handleVerified = useCallback(() => setStage("form"), []);
  const handleCancel = useCallback(() => setStage("idle"), []);

  if (state.status === "success") {
    return (
      <section className="a-card" aria-labelledby="eposta">
        <h2 id="eposta" className="c-footer__title">
          {t.fields.email}
        </h2>

        <p className="notice notice--success mt-4" role="status">
          {state.message}
        </p>

        <p
          className="mt-4 text-xs leading-relaxed"
          style={{ color: "var(--c-muted)" }}
        >
          {s.emailChangeNotice}
        </p>

        <p
          className="mt-2 text-xs leading-relaxed"
          style={{ color: "var(--c-muted)" }}
        >
          {t.authUi.checkSpam}
        </p>
      </section>
    );
  }

  return (
    <section className="a-card" aria-labelledby="eposta">
      <h2 id="eposta" className="c-footer__title">
        {t.fields.email}
      </h2>

      <p className="mt-3 text-sm" style={{ color: "var(--c-ink)" }}>
        {/*
          Adres MASKELENIYOR. Ekran paylasimi veya omuz
          surfunde tam adres gorunmesin; kullanici zaten
          kendi adresini biliyor.
        */}
        {maskEmail(currentEmail)}
      </p>

      {stage === "idle" && (
        <button
          type="button"
          onClick={() => setStage("stepup")}
          className="c-btn c-btn--ghost mt-5"
        >
          {s.changeEmail}
        </button>
      )}

      {stage === "stepup" && (
        <div className="mt-5">
          <StepUpPrompt
            title={s.verifyIdentity}
            description={s.verifyIdentityEmail}
            onVerified={handleVerified}
            onCancel={handleCancel}
          />
        </div>
      )}

      {stage === "form" && (
        <form action={formAction} noValidate className="mt-5 flex flex-col gap-4">
          {state.status === "error" && !state.needsStepUp && (
            <p className="notice notice--error" role="alert">
              {state.message}
            </p>
          )}

          <EmailField
            label={s.newEmail}
            name="newEmail"
            autoComplete="email"
            placeholder={s.newEmailPlaceholder}
            autoFocus
            hint={s.newEmailHint}
          />

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={pending}
              className="c-btn c-btn--solid"
              style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
            >
              {pending ? t.authUi.sending : s.sendVerification}
            </button>

            <button
              type="button"
              onClick={() => setStage("idle")}
              className="c-btn c-btn--ghost"
            >
              {t.common.cancel}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}