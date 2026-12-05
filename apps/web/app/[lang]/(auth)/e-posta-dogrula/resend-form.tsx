"use client";

import { useActionState } from "react";
import { useI18n } from "@/i18n/client";
import { resendVerificationAction, type ResendState } from "./actions";
import { TurnstileSlot, Notice } from "@/components/auth-shell";
import { EmailField } from "@/components/email-field";

// ============================================================
//  DOGRULAMA E-POSTASINI TEKRAR GONDER
//
//  MADDE 3 — Sonuc mesaji HER ZAMAN ayni: adres kayitli
//  olsun olmasin "gonderildi" denir. Aksi halde bu form
//  bir "kim uye" sorgulama araci olur.
// ============================================================


const initial: ResendState = { status: "idle" };

export function ResendForm() {
  const [state, formAction, pending] = useActionState(
    resendVerificationAction as (state: ResendState, formData: FormData) => Promise<ResendState>,
    initial,
  );
  const { t } = useI18n();

  if (state.status === "success") {
    return (
      <>
        <Notice tone="success">{state.message}</Notice>

        <p
          className="mt-5 text-sm leading-relaxed"
          style={{ color: "var(--color-smoke)" }}
        >
          {t.authUi.checkSpam}
        </p>
      </>
    );
  }

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      {state.status === "error" && (
        <Notice tone="error">{state.message}</Notice>
      )}

      <EmailField name="email" autoComplete="email" />

      <TurnstileSlot />

      <button
        type="submit"
        disabled={pending}
        className="btn btn--gold w-full"
        style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
      >
        {pending ? t.authUi.sending : t.authUi.sendNewLink}
      </button>
    </form>
  );
}