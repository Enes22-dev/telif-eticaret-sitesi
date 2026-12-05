"use client";

import { useActionState, useState, useRef } from "react";
import { updateSettingsAction, type SettingsState } from "./actions";

// ============================================================
//  AYARLAR (Madde 38)
//
//  GUvenlik (Madde 12.2 — Step-up):
//   - updateSettingsAction: hassas alanlar (kargo ucreti,
//     ucretsiz esik, IBAN, hesap sahibi) DEGISIRSE
//     requireStepUp ZORUNLU. needsStepUp donerse sifre
//     alani acilir.
//   - IBAN backend'de TR\\d{24} formatinda dogrulanir.
//   - Mass assignment: yalnizca SETTINGS key'leri kabul
//     edilir; bilinmeyen form alanlari yok sayilir.
//
//  Tek bir form tum ayarlari gonderebilir; backend sadece
//  gelenleri yazar (allowlist).
// ============================================================

const FIELDS: { key: string; label: string; type: string; sensitive: boolean; placeholder?: string }[] = [
  { key: "SHIPPING_FEE", label: "Kargo ücreti (₺)", type: "money", sensitive: true },
  { key: "FREE_SHIPPING_THRESHOLD", label: "Ücretsiz kargo eşiği (₺)", type: "money", sensitive: true },
  { key: "BANK_IBAN", label: "IBAN", type: "iban", sensitive: true, placeholder: "" },
  { key: "BANK_ACCOUNT_NAME", label: "Hesap sahibi", type: "text", sensitive: true },
  { key: "COMPANY_TITLE", label: "Firma unvanı", type: "text", sensitive: false },
  { key: "COMPANY_ADDRESS", label: "Adres", type: "longtext", sensitive: false },
  { key: "COMPANY_TAX_OFFICE", label: "Vergi dairesi", type: "text", sensitive: false },
  { key: "COMPANY_TAX_NUMBER", label: "Vergi numarası", type: "text", sensitive: false },
  { key: "COMPANY_MERSIS", label: "MERSİS numarası", type: "text", sensitive: false },
  { key: "COMPANY_PHONE", label: "Telefon", type: "text", sensitive: false },
  { key: "COMPANY_EMAIL", label: "E-posta", type: "email", sensitive: false },
  { key: "COMPANY_WHATSAPP", label: "WhatsApp", type: "text", sensitive: false },
  { key: "COMPANY_INSTAGRAM", label: "Instagram adresi", type: "url", sensitive: false, placeholder: "https://example.org" },
  { key: "COMPANY_FACEBOOK", label: "Facebook adresi", type: "url", sensitive: false, placeholder: "https://example.org" },
  { key: "ETBIS_URL", label: "ETBİS doğrulama adresi", type: "url", sensitive: false, placeholder: "https://..." },
  { key: "SHIPPING_DURATION", label: "Teslimat süresi (metin)", type: "text", sensitive: false },
  { key: "RETURN_PERIOD_DAYS", label: "İade süresi (gün)", type: "number", sensitive: false },
];

export function SettingsForm({ values }: { values: Record<string, string> }) {
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(
    updateSettingsAction,
    { status: "idle" },
  );
  const [showPw, setShowPw] = useState(false);

  return (
    <form
      action={formAction}
      onSubmit={() => {
        if (state.status === "error" && state.needsStepUp) setShowPw(true);
      }}
      className="panel"
    >
      <div className="panel-head">
        <h2 className="panel-title">Site ayarları</h2>
      </div>
      <div className="panel-body grid gap-3 sm:grid-cols-2">
        {state.status === "error" && (
          <div className="notice notice--error sm:col-span-2">{state.message}</div>
        )}
        {state.status === "success" && (
          <div className="notice notice--success sm:col-span-2">{state.message}</div>
        )}

        {FIELDS.map((f) => (
          <div
            key={f.key}
            className={`field ${f.type === "longtext" ? "sm:col-span-2" : ""}`}
          >
            <label className="label" htmlFor={f.key}>
              {f.label}
              {f.sensitive && <span style={{ color: "var(--color-gold)" }}> · şifre sorar</span>}
            </label>
            {f.type === "longtext" ? (
              <textarea
                id={f.key}
                name={f.key}
                className="textarea"
                defaultValue={values[f.key] ?? ""}
                maxLength={1000}
              />
            ) : (
              <input
                id={f.key}
                name={f.key}
                className="input"
                defaultValue={values[f.key] ?? ""}
                placeholder={f.placeholder}
                type={f.type === "number" ? "number" : f.type === "email" ? "email" : f.type === "url" ? "url" : "text"}
                inputMode={f.type === "money" ? "decimal" : undefined}
                min={f.type === "number" ? 0 : undefined}
                max={f.type === "number" ? 3650 : undefined}
              />
            )}
          </div>
        ))}

        {showPw && (
          <div className="field sm:col-span-2">
            <label className="label" htmlFor="pw">
              Yönetici şifreniz (hassas ayar değişikliği — step-up)
            </label>
            <input
              id="pw"
              name="password"
              type="password"
              className="input"
              autoComplete="current-password"
              required
            />
          </div>
        )}

        <div className="sm:col-span-2">
          <button type="submit" className="btn btn--gold btn--sm" disabled={pending}>
            {pending ? "Kaydediliyor…" : "Kaydet"}
          </button>
        </div>
      </div>
    </form>
  );
}
