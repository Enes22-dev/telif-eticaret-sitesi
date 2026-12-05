"use client";

import { useId, useState } from "react";
import { useI18n } from "@/i18n/client";

// ============================================================
//  SIFRE ALANI
//
//  Kullanici yazarken canli geri bildirim verir: esik altinda
//  kalan uzunluk icin "en az N karakter" uyarisi. Esik burada
//  SABIT tutuluyor; sunucu tarafi kural
//  packages/core/src/auth/password.ts -> PASSWORD_MIN_LENGTH
//  degisirse bu deger de guncellenmeli.
// ============================================================

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

export function PasswordField({
  label,
  name,
  autoComplete,
  placeholder = "••••••••",
  errors,
}: {
  label: string;
  name: string;
  autoComplete?: string;
  placeholder?: string;
  errors?: string[];
}) {
  const id = useId();
  const { t } = useI18n();
  const [length, setLength] = useState(0);

  const hasError = Boolean(errors?.length);
  const tooShort = length > 0 && length < PASSWORD_MIN_LENGTH;
  const errorId = `${name}-error`;
  const hintId = `${name}-hint`;

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label}
      </label>

      <input
        id={id}
        name={name}
        type="password"
        className="field__input"
        autoComplete={autoComplete}
        placeholder={placeholder}
        maxLength={PASSWORD_MAX_LENGTH}
        onChange={(e) => setLength(e.target.value.length)}
        aria-invalid={hasError || tooShort || undefined}
        aria-describedby={
          [hasError ? errorId : null, hintId].filter(Boolean).join(" ") ||
          undefined
        }
      />

      {hasError ? (
        <span id={errorId} className="field__error" role="alert">
          {errors![0]}
        </span>
      ) : tooShort ? (
        <span id={hintId} className="field__error" role="alert">
          {t.fields.passwordTooShort(PASSWORD_MIN_LENGTH, length)}
        </span>
      ) : (
        <span id={hintId} className="field__hint">
          {t.fields.passwordHint(PASSWORD_MIN_LENGTH)}
        </span>
      )}
    </div>
  );
}
