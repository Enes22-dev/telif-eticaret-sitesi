"use client";

import { useActionState } from "react";
import { TurnstileSlot } from "@/components/auth-shell";
import { EmailField } from "@/components/email-field";
import { sendContactAction, type ContactState } from "./actions";
import { useI18n } from "@/i18n/client";

// ============================================================
//  ILETISIM FORMU
//
//  Uyeliksiz erisilebilir. Rate limit, captcha ve
//  header injection koruması sunucuda (actions.ts).
// ============================================================

const initial: ContactState = { status: "idle" };

export function ContactForm() {
  const [state, formAction, pending] = useActionState(
    sendContactAction,
    initial,
  );
  const { t } = useI18n();
  const c = t.contact;

  const errors = state.status === "error" ? state.fieldErrors : undefined;

  if (state.status === "success") {
    return (
      <div
        className="rounded-sm border p-6 text-center"
        style={{
          borderColor: "color-mix(in srgb, var(--c-accent) 45%, transparent)",
          background: "color-mix(in srgb, var(--c-accent) 7%, transparent)",
        }}
      >
        <div
          className="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
          style={{
            background: "color-mix(in srgb, var(--c-accent) 18%, transparent)",
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--c-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M20 6 9 17l-5-5" />
          </svg>
        </div>

        <p className="mt-4 text-sm" style={{ color: "var(--c-ink)" }}>
          {state.message}
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5">
      {state.status === "error" && (
        <p className="notice notice--error" role="alert">
          {state.message}
        </p>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <ContactField
          label={c.name}
          name="name"
          autoComplete="name"
          maxLength={100}
          errors={errors?.name}
        />

        <EmailField
          name="email"
          autoComplete="email"
          errors={errors?.email}
        />
      </div>

      <ContactField
        label={c.subject}
        name="subject"
        maxLength={150}
        placeholder={c.subjectPlaceholder}
        errors={errors?.subject}
      />

      <div className="field">
        <label className="field__label" htmlFor="message">
          {c.message}
        </label>
        <textarea
          id="message"
          name="message"
          className="field__input"
          rows={6}
          maxLength={3000}
          placeholder={c.messagePlaceholder}
          aria-invalid={errors?.message ? true : undefined}
        />
        {errors?.message ? (
          <span className="field__error" role="alert">
            {errors.message[0]}
          </span>
        ) : (
          <span className="field__hint">{c.maxChars}</span>
        )}
      </div>

      <TurnstileSlot />

      <button
        type="submit"
        disabled={pending}
        className="c-btn c-btn--solid self-start"
        style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
      >
        {pending ? t.authUi.sending : c.send}
      </button>

      <p className="text-xs leading-relaxed" style={{ color: "var(--c-muted)" }}>
        {c.privacyNote}
      </p>
    </form>
  );
}

function ContactField({
  label,
  name,
  errors,
  ...rest
}: {
  label: string;
  name: string;
  errors?: string[];
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={name}>
        {label}
      </label>
      <input
        id={name}
        name={name}
        className="field__input"
        aria-invalid={errors?.length ? true : undefined}
        {...rest}
      />
      {errors?.length ? (
        <span className="field__error" role="alert">
          {errors[0]}
        </span>
      ) : null}
    </div>
  );
}