"use client";

import Link from "next/link";
import { useActionState } from "react";
import { resetPasswordAction, type ResetState } from "./actions";
import { AuthShell, Field, Notice } from "@/components/auth-shell";
import { PasswordField } from "@/components/password-field";
import { useI18n } from "@/i18n/client";

// ============================================================
//  SIFRE YENILEME
//
//  Token adres satirindan gelir ve gizli alanla tasinir.
//  MADDE 12 — Token tek kullanimlik; yenileme sonrasi
//  kullanicinin TUM oturumlari kapatilir. Sifre sifirlamanin
//  yaygin sebebi hesabin ele gecirilmis olmasi; saldirganin
//  oturumu acik kalmamali.
// ============================================================

const initial: ResetState = { status: "idle" };

export function ResetForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(
    resetPasswordAction,
    initial,
  );
  const { t, href } = useI18n();
  const a = t.authUi;

  // ----------------------------------------------------------
  //  BASARILI
  // ----------------------------------------------------------
  if (state.status === "success") {
    return (
      <AuthShell
        title={a.passwordUpdatedTitle}
        subtitle={a.passwordUpdatedSubtitle}
      >
        <div className="flex flex-col items-center text-center">
          <div
            className="flex h-14 w-14 items-center justify-center rounded-full"
            style={{ background: "rgba(201,162,39,0.16)" }}
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="var(--color-gold-light)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </div>

          <p
            className="mt-5 text-sm leading-relaxed"
            style={{ color: "var(--color-smoke)" }}
          >
            {a.otherSessionsClosed}
          </p>

          <Link href={href("/giris")} className="btn btn--gold mt-7 w-full">
            {t.header.login}
          </Link>
        </div>
      </AuthShell>
    );
  }

  // ----------------------------------------------------------
  //  FORM
  // ----------------------------------------------------------
  return (
    <AuthShell
      title={a.newPasswordTitle}
      subtitle={a.newPasswordSubtitle}
      footer={
        <Link href={href("/giris")} className="link-muted">
          {a.backToLogin}
        </Link>
      }
    >
      <form action={formAction} noValidate className="flex flex-col gap-5">
        {/* Token gizli alanda tasiniyor; dogrulama SUNUCUDA. */}
        <input type="hidden" name="token" value={token} />

        {state.status === "error" && (
          <Notice tone="error">{state.message}</Notice>
        )}

        <PasswordField
          label={a.newPassword}
          name="password"
          autoComplete="new-password"
        />

        <Field
          label={a.newPasswordRepeat}
          name="passwordConfirm"
          type="password"
          autoComplete="new-password"
          placeholder="••••••••••"
          maxLength={128}
        />

        <button
          type="submit"
          disabled={pending}
          className="btn btn--gold mt-1 w-full"
          style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
        >
          {pending ? a.saving : a.savePassword}
        </button>
      </form>
    </AuthShell>
  );
}

// ============================================================
//  TOKEN YOK
// ============================================================

export function MissingToken() {
  const { t, href } = useI18n();
  const a = t.authUi;
  return (
    <AuthShell
      title={a.invalidLinkTitle}
      subtitle={a.invalidLinkSubtitle}
      footer={
        <Link href={href("/giris")} className="link-muted">
          {a.backToLogin}
        </Link>
      }
    >
      <div className="flex flex-col gap-6">
        <p
          className="text-sm leading-relaxed"
          style={{ color: "var(--color-smoke)" }}
        >
          {a.resetLinkInfo}
        </p>

        <Link href={href("/sifremi-unuttum")} className="btn btn--gold w-full">
          {a.requestNewLink}
        </Link>
      </div>
    </AuthShell>
  );
}