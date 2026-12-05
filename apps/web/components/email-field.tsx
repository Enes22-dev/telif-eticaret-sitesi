"use client";

import { useId, useState } from "react";
import { useI18n } from "@/i18n/client";

// ============================================================
//  E-POSTA ALANI
//
//  "@" iceren gecerli bir e-posta beklenir (bkz. emailSchema).
//  Tarayicinin kendi type="email" dogrulamasi noValidate ile
//  kapatildigi icin (Turkce, tutarli hata metinleri istiyoruz),
//  "@" eksikse kullaniciyi burada uyariyoruz — aksi halde
//  sunucuya gidene kadar hicbir geri bildirim gormuyordu.
// ============================================================

export function EmailField({
  label,
  name,
  autoComplete,
  placeholder,
  maxLength = 254,
  defaultValue,
  errors,
  required,
  hint,
  autoFocus,
}: {
  label?: string;
  name: string;
  autoComplete?: string;
  placeholder?: string;
  maxLength?: number;
  defaultValue?: string;
  errors?: string[];
  required?: boolean;
  /** "@" uyarisi yokken gosterilecek ek aciklama. */
  hint?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  const { t } = useI18n();
  const [value, setValue] = useState(defaultValue ?? "");

  const hasError = Boolean(errors?.length);
  const missingAt = value.length > 0 && !value.includes("@");
  const errorId = `${name}-error`;
  const hintId = `${name}-hint`;

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label ?? t.fields.email}
      </label>

      <input
        id={id}
        name={name}
        type="email"
        className="field__input"
        autoComplete={autoComplete}
        placeholder={placeholder ?? t.fields.emailPlaceholder}
        maxLength={maxLength}
        required={required}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        aria-invalid={hasError || missingAt || undefined}
        aria-describedby={
          [hasError ? errorId : null, missingAt ? hintId : null]
            .filter(Boolean)
            .join(" ") || undefined
        }
      />

      {hasError ? (
        <span id={errorId} className="field__error" role="alert">
          {errors![0]}
        </span>
      ) : missingAt ? (
        <span id={hintId} className="field__error" role="alert">
          {t.fields.emailMissingAt}
        </span>
      ) : hint ? (
        <span id={hintId} className="field__hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}
