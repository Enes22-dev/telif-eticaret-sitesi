"use client";

import Link from "next/link";
import { useActionState } from "react";
import {
  AuthShell,
  Field,
  TurnstileSlot,
  Notice,
} from "@/components/auth-shell";
import { EmailField } from "@/components/email-field";
import { PhoneField } from "@/components/phone-field";
import { PasswordField } from "@/components/password-field";
import { registerAction, type ActionState } from "../actions";
import { useI18n } from "@/i18n/client";

const initial: ActionState = { status: "idle" };

export default function KayitForm() {
  const [state, formAction, pending] = useActionState(registerAction, initial);
  const { t, href } = useI18n();
  const a = t.authUi;

  const errors = state.status === "error" ? state.fieldErrors : undefined;
  const values = state.status === "error" ? state.values : undefined;

  // Basari ekrani: form gizlenir, yonlendirme metni kalir.
  if (state.status === "success") {
    return (
      <AuthShell
        title={a.checkEmailTitle}
        subtitle={a.checkEmailSubtitle}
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
          {a.linkValidity}
        </p>
      </AuthShell>
    );
  }

  const kvkkError = errors?.kvkkConsent?.[0];

  /*
    Hicbir alana eslesmeyen hatalar.

    Zod bazi kurallarda (ornegin z.literal) bos bir path
    dondurebiliyor; o durumda hata "_form" anahtarina duser.
    Burada gostermezsek kullanici "bir alanda sorun var"
    yazisini gorur ama hangi alan oldugunu ASLA ogrenemez.
  */
  const formErrors = errors?._form ?? [];

  return (
    <AuthShell
      title={a.registerTitle}
      subtitle={a.registerSubtitle}
      wide
      footer={
        <span style={{ color: "var(--color-smoke)" }}>
          {a.haveAccount}{" "}
          <Link href={href("/giris")} className="link-gold">
            {t.header.login}
          </Link>
        </span>
      }
    >
      {/*
        noValidate: tarayicinin kendi baloncuklari yerine
        kendi hata metinlerimizi gosteriyoruz. Tutarli ve
        Turkce; tarayici mesajlari dile ve surume gore degisir.
        Gercek dogrulama zaten SUNUCUDA (MADDE 1.5).
      */}
      <form action={formAction} noValidate className="flex flex-col gap-5">
        {state.status === "error" && (
          <div className="flex flex-col gap-2">
            <Notice tone="error">{state.message}</Notice>

            {formErrors.map((msg, i) => (
              <span key={i} className="field__error" role="alert">
                {msg}
              </span>
            ))}
          </div>
        )}

        <Field
          label={a.fullName}
          name="fullName"
          autoComplete="name"
          placeholder={a.fullNamePlaceholder}
          maxLength={100}
          defaultValue={values?.fullName}
          errors={errors?.fullName}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <EmailField
            name="email"
            autoComplete="email"
            defaultValue={values?.email}
            errors={errors?.email}
          />

          <PhoneField
            name="phone"
            defaultValue={values?.phone}
            errors={errors?.phone}
          />
        </div>

        <PasswordField
          label={a.password}
          name="password"
          autoComplete="new-password"
          errors={errors?.password}
        />

        {/* ------------------------------------------------------
            ONAYLAR

            MADDE 7 — KVKK onayi ZORUNLU, pazarlama izinleri
            istege bagli ve VARSAYILAN KAPALI. Onceden isaretli
            kutu gecerli riza sayilmaz (IYS).
            ------------------------------------------------------ */}
        <div
          className="flex flex-col gap-4 rounded-md border p-4"
          style={{
            // Hata varsa cerceve kirmizi — ama TEK basina
            // renge guvenmiyoruz, altinda metin de var.
            borderColor: kvkkError
              ? "rgba(168,69,58,0.55)"
              : "rgba(201,162,39,0.16)",
            background: "rgba(10,9,8,0.4)",
          }}
        >
          <label className="check" htmlFor="kvkkConsent">
            <input
              id="kvkkConsent"
              name="kvkkConsent"
              type="checkbox"
              className="check__box"
              aria-invalid={kvkkError ? true : undefined}
              aria-describedby={kvkkError ? "kvkkConsent-error" : undefined}
            />
            <span className="check__text">
              <Link href={href("/kvkk")} target="_blank" className="link-gold">
                {a.kvkkLink}
              </Link>
              {a.kvkkAccept}
            </span>
          </label>

          {kvkkError && (
            <span id="kvkkConsent-error" className="field__error" role="alert">
              {kvkkError}
            </span>
          )}

          <div
            className="h-px w-full"
            style={{ background: "rgba(201,162,39,0.12)" }}
          />

          <label className="check" htmlFor="marketingEmailConsent">
            <input
              id="marketingEmailConsent"
              name="marketingEmailConsent"
              type="checkbox"
              className="check__box"
            />
            <span className="check__text">
              {a.marketingEmail}
            </span>
          </label>

          <label className="check" htmlFor="marketingSmsConsent">
            <input
              id="marketingSmsConsent"
              name="marketingSmsConsent"
              type="checkbox"
              className="check__box"
            />
            <span className="check__text">
              {a.marketingSms}
            </span>
          </label>
        </div>

        <TurnstileSlot />

        <button
          type="submit"
          className="btn btn--gold mt-1 w-full"
          disabled={pending}
          style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
        >
          {pending ? a.creating : a.registerTitle}
        </button>
      </form>
    </AuthShell>
  );
}