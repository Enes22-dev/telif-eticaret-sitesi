"use client";

import { useId, useState } from "react";
import { useI18n } from "@/i18n/client";
import {
  COUNTRY_CODES,
  DEFAULT_COUNTRY_ISO2,
  splitInternationalPhone,
} from "@/lib/country-codes";

// ============================================================
//  TELEFON ALANI
//
//  Rastgele karakter girisini engeller: yalnizca rakam kabul
//  edilir. Turkiye icin en fazla 10 hane (5XXXXXXXXX, basinda
//  0 olmadan); diger ulkeler icin en fazla 14 hane.
//
//  Forma giden deger GIZLI alandadir:
//    Turkiye  → "5XXXXXXXXX"            (eski kayitlarla ayni)
//    diger    → "+<ulke kodu><numara>"  (E.164)
//  Sunucu dogrulamasi: core validation/auth.ts -> phoneSchema.
// ============================================================

const MAX_DIGITS_TR = 10;
const MAX_DIGITS_OTHER = 14;

function sanitize(raw: string | undefined, max: number): string {
  return (raw ?? "").replace(/\D/g, "").slice(0, max);
}

function initialState(defaultValue?: string) {
  const intl = defaultValue ? splitInternationalPhone(defaultValue) : null;
  if (intl && intl.iso2 !== DEFAULT_COUNTRY_ISO2) {
    return { country: intl.iso2, value: sanitize(intl.national, MAX_DIGITS_OTHER) };
  }
  return {
    country: DEFAULT_COUNTRY_ISO2,
    value: sanitize(intl ? intl.national : defaultValue, MAX_DIGITS_TR),
  };
}

export function PhoneField({
  label,
  name,
  defaultValue,
  errors,
  required,
}: {
  label?: string;
  name: string;
  defaultValue?: string;
  errors?: string[];
  required?: boolean;
}) {
  const id = useId();
  const { t } = useI18n();
  const hasError = Boolean(errors?.length);
  const errorId = `${name}-error`;
  const hintId = `${name}-hint`;

  const [initial] = useState(() => initialState(defaultValue));
  const [country, setCountry] = useState(initial.country);
  const [value, setValue] = useState(initial.value);

  const selected =
    COUNTRY_CODES.find((c) => c.iso2 === country) ?? COUNTRY_CODES[0];
  const isTr = selected.iso2 === DEFAULT_COUNTRY_ISO2;
  const maxDigits = isTr ? MAX_DIGITS_TR : MAX_DIGITS_OTHER;

  const submitted = value ? (isTr ? value : `+${selected.dial}${value}`) : "";

  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>
        {label ?? t.fields.phone}
      </label>

      <input type="hidden" name={name} value={submitted} />

      <div className="field__phone-row" style={{ display: "flex", gap: 8 }}>
        <select
          aria-label={t.fields.countryCode}
          value={country}
          onChange={(e) => {
            const next = e.target.value;
            setCountry(next);
            setValue((v) =>
              sanitize(v, next === DEFAULT_COUNTRY_ISO2 ? MAX_DIGITS_TR : MAX_DIGITS_OTHER),
            );
          }}
          className="field__input"
          style={{ flex: "0 0 auto", width: "auto", paddingInlineEnd: "1.5rem" }}
        >
          {COUNTRY_CODES.map((c) => (
            <option key={c.iso2} value={c.iso2}>
              {c.flag} +{c.dial}
            </option>
          ))}
        </select>

        <input
          id={id}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          placeholder={isTr ? "5XX XXX XX XX" : undefined}
          maxLength={maxDigits}
          value={value}
          onChange={(e) => setValue(sanitize(e.target.value, maxDigits))}
          aria-invalid={hasError || undefined}
          aria-describedby={
            [hasError ? errorId : null, hintId].filter(Boolean).join(" ") ||
            undefined
          }
          required={required}
          className="field__input"
          style={{ flex: 1 }}
        />
      </div>

      <span id={hintId} className="field__hint">
        {isTr ? t.fields.phoneHintTr : t.fields.phoneHintOther(selected.dial)}
      </span>

      {hasError && (
        <span id={errorId} className="field__error" role="alert">
          {errors![0]}
        </span>
      )}
    </div>
  );
}
