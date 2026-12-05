"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  AuthShell,
  TurnstileSlot,
  Notice,
} from "@/components/auth-shell";
import { EmailField } from "@/components/email-field";
import { requestPasswordResetAction, type ResetState } from "./actions";
import { useI18n } from "@/i18n/client";

const initial: ResetState = { status: "idle" };

export function SifremiUnuttumForm() {
  const [state, formAction, pending] = useActionState(
    requestPasswordResetAction,
    initial,
  );
  const { t, href } = useI18n();
  const a = t.authUi;

  // Basari: form gizlenir. Mesaj bilincli olarak belirsiz —
  // adres kayitli olsun olmasin ayni metin doner (MADDE 3).
  if (state.status === "success") {
    return (
      <AuthShell
        title={a.linkSentTitle}
        footer={
          <Link href={href("/giris")} className="link-gold">
            {a.backToLogin}
          </Link>
        }
      >
        <Notice tone="success">{state.message}</Notice>

        <p
          className="mt-5 text-sm leading-relaxed"
          style={{ color: "var(--color-smoke)" }}
        >
          {a.resetLinkSentInfo}
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={a.forgotPassword}
      subtitle={a.forgotSubtitle}
      footer={
        <Link href={href("/giris")} className="link-muted">
          {a.backToLogin}
        </Link>
      }
    >
      <form action={formAction} noValidate className="flex flex-col gap-5">
        {state.status === "error" && (
          <Notice tone="error">{state.message}</Notice>
        )}

        <EmailField name="email" autoComplete="email" autoFocus />

        <TurnstileSlot />

        <button
          type="submit"
          className="btn btn--gold mt-1 w-full"
          disabled={pending}
          style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
        >
          {pending ? a.sending : a.sendResetLink}
        </button>
      </form>
    </AuthShell>
  );
}