"use client";

import Link from "next/link";
import { useI18n } from "@/i18n/client";

// ============================================================
//  KIMLIK SAYFALARI KABUGU
//
//  Alti sayfa ayni iskeleti paylasir: karartilmis arka plan,
//  imza yayi ve ortalanmis kart. Tekrar yerine tek kaynak.
// ============================================================

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  wide = false,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Kayit formu gibi uzun formlar icin genis kart. */
  wide?: boolean;
}) {
  const { t, href } = useI18n();

  return (
    <div className="relative min-h-dvh overflow-hidden">
      {/* Arka plan gorseli */}
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/background/background.png')" }}
        aria-hidden="true"
      />

      {/* Karartma — form okunabilirligi icin arka plan
          bilincli olarak bastirildi. */}
      <div
        className="absolute inset-0"
        style={{ background: "rgba(10, 9, 8, 0.82)" }}
        aria-hidden="true"
      />

      {/* IMZA OGESI — logodaki ic ice halkalarin yankisi */}
      <div className="arc arc--outer" aria-hidden="true" />
      <div className="arc arc--inner" aria-hidden="true" />

      <div className="relative flex min-h-dvh flex-col items-center justify-center px-5 py-10 sm:px-6">
        {/* Marka — ana sayfaya doner */}
        <Link
          href={href("/")}
          className="wordmark rise mb-8 text-base no-underline transition-opacity hover:opacity-75 sm:text-lg"
          style={{ color: "var(--color-gold-light)" }}
        >
          {t.collection.backToHome}
        </Link>

        <div
          className="rise w-full"
          style={{
            maxWidth: wide ? "34rem" : "26rem",
            animationDelay: "80ms",
          }}
        >
          <div
            className="rounded-[10px] border p-7 sm:p-9"
            style={{
              borderColor: "rgba(201,162,39,0.26)",
              background: "rgba(20,18,15,0.92)",
              boxShadow: "0 32px 64px -24px rgba(0,0,0,0.9)",
            }}
          >
            <h1
              className="font-display"
              style={{
                fontSize: "1.75rem",
                fontWeight: 400,
                letterSpacing: "0.06em",
                lineHeight: 1.2,
                color: "var(--color-bone)",
              }}
            >
              {title}
            </h1>

            {subtitle && (
              <p
                className="mt-3 text-sm leading-relaxed"
                style={{ color: "var(--color-smoke)" }}
              >
                {subtitle}
              </p>
            )}

            <div className="mt-7">{children}</div>
          </div>

          {footer && (
            <div className="mt-6 text-center text-sm">{footer}</div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================
//  FORM ALANI
// ============================================================

export function Field({
  label,
  name,
  type = "text",
  autoComplete,
  required,
  placeholder,
  hint,
  errors,
  ...rest
}: {
  label: string;
  name: string;
  type?: string;
  autoComplete?: string;
  required?: boolean;
  placeholder?: string;
  hint?: string;
  errors?: string[];
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const hasError = Boolean(errors?.length);
  const errorId = `${name}-error`;
  const hintId = `${name}-hint`;

  return (
    <div className="field">
      <label className="field__label" htmlFor={name}>
        {label}
      </label>

      <input
        id={name}
        name={name}
        type={type}
        className="field__input"
        autoComplete={autoComplete}
        required={required}
        placeholder={placeholder}
        aria-invalid={hasError || undefined}
        // Hata ve ipucu metinleri ekran okuyucuya baglaniyor.
        aria-describedby={
          [hasError ? errorId : null, hint ? hintId : null]
            .filter(Boolean)
            .join(" ") || undefined
        }
        {...rest}
      />

      {hint && !hasError && (
        <span id={hintId} className="field__hint">
          {hint}
        </span>
      )}

      {hasError && (
        <span id={errorId} className="field__error" role="alert">
          {errors![0]}
        </span>
      )}
    </div>
  );
}

// ============================================================
//  ONAY KUTUSU
// ============================================================

export function Checkbox({
  name,
  children,
  defaultChecked,
  required,
}: {
  name: string;
  children: React.ReactNode;
  defaultChecked?: boolean;
  required?: boolean;
}) {
  return (
    <label className="check" htmlFor={name}>
      <input
        id={name}
        name={name}
        type="checkbox"
        className="check__box"
        defaultChecked={defaultChecked}
        required={required}
      />
      <span className="check__text">{children}</span>
    </label>
  );
}

// ============================================================
//  TURNSTILE YUVASI
//
//  Widget buraya gelecek ve "cf-turnstile-response" adinda
//  gizli bir input uretecek. Action o alani okuyor.
//
//  MADDE 16.4 — Widget'in gorunmesi koruma SAGLAMAZ.
//  Asil dogrulama sunucuda, verifyTurnstile ile yapiliyor.
// ============================================================

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => void;
    };
  }
}

export function TurnstileSlot() {
  const { locale } = useI18n();
  const ref = useRef<HTMLDivElement>(null);
  const rendered = useRef(false);

  useEffect(() => {
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
    if (!siteKey || rendered.current) return;

    function render() {
      if (window.turnstile && ref.current && !rendered.current) {
        window.turnstile.render(ref.current, {
          sitekey: siteKey,
          theme: "dark",
          // Dogrulama kutusu da sayfanin dilinde.
          language: locale,
        });
        rendered.current = true;
      }
    }

    if (window.turnstile) {
      render();
    } else {
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js";
      script.async = true;
      script.onload = render;
      document.head.appendChild(script);
    }
  }, [locale]);

  return <div ref={ref} />;
}

// ============================================================
//  BILDIRIM
// ============================================================

export function Notice({
  tone,
  children,
}: {
  tone: "error" | "success";
  children: React.ReactNode;
}) {
  return (
    <p
      className={`notice notice--${tone}`}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </p>
  );
}