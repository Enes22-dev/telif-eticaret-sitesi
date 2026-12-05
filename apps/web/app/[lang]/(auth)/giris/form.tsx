"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  AuthShell,
  Field,
  Checkbox,
  TurnstileSlot,
  Notice,
} from "@/components/auth-shell";
import { EmailField } from "@/components/email-field";
import { loginAction, type ActionState } from "../actions";
import { useI18n } from "@/i18n/client";

const initial: ActionState = { status: "idle" };

export default function GirisForm({ returnTo }: { returnTo?: string }) {
  const [state, formAction, pending] = useActionState(loginAction, initial);
  const { t, href } = useI18n();
  const a = t.authUi;

  return (
    <AuthShell
      title={a.loginTitle}
      subtitle={a.loginSubtitle}
      footer={
        <span style={{ color: "var(--color-smoke)" }}>
          {a.noAccount}{" "}
          <Link href={href("/kayit")} className="link-gold">
            {t.header.register}
          </Link>
        </span>
      }
    >
      <form action={formAction} className="flex flex-col gap-5">
        {/*
          GERI DONUS ADRESI

          Kullanici sepetteyken giris sayfasina duserse,
          giristen sonra sepete geri doner.

          MADDE 28 — Bu alan GUVENILIR KABUL EDILMEZ.
          Sunucu yalnizca "/" ile baslayan ve "//" ile
          baslamayan yollari kabul eder; disaridan gelen
          tam URL'ler reddedilir.
        */}
        {returnTo && <input type="hidden" name="donus" value={returnTo} />}

        {state.status === "error" && (
          <Notice tone="error">{state.message}</Notice>
        )}

        <EmailField name="email" autoComplete="email" />

        <Field
          label={a.password}
          name="password"
          type="password"
          autoComplete="current-password"
          placeholder="••••••••••"
          maxLength={128}
        />

        <div className="flex items-center justify-between gap-4">
          <Checkbox name="rememberMe">{a.rememberMe}</Checkbox>

          <Link href={href("/sifremi-unuttum")} className="link-muted whitespace-nowrap">
            {a.forgotPassword}
          </Link>
        </div>

        <TurnstileSlot />

        <button
          type="submit"
          className="btn btn--gold mt-1 w-full"
          disabled={pending}
          style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
        >
          {pending ? a.loggingIn : t.header.login}
        </button>
      </form>
    </AuthShell>
  );
}