"use client";

import { useRouter } from "next/navigation";
import { useState, useActionState, useTransition } from "react";
import {
  startTotpSetupAction,
  confirmTotpSetupAction,
  disableTotpAction,
  regenerateBackupCodesAction,
  type TwoFactorState,
} from "@/app/[lang]/(auth)/iki-adimli/actions";
import { useI18n } from "@/i18n/client";

// ============================================================
//  IKI ADIMLI DOGRULAMA
//
//  Kurulum IKI ADIM: once secret uretilir ve QR gosterilir,
//  sonra kullanici kodu girip DOGRULAR. Tek adimda acilsaydi
//  ve uygulama yanlis kurulmus olsaydi kullanici hesabina
//  bir daha giremezdi.
//
//  QR SUNUCUDA uretilir (data URI). Harici bir QR servisi
//  kullanmak secret'i o servise gondermek olurdu.
//
//  Yedek kodlar SADECE BIR KEZ gosterilir — DB'de yalnizca
//  hash'leri duruyor, geri getirilemez.
// ============================================================

const initial: TwoFactorState = { status: "idle" };

type SetupData = {
  secret: string;
  qrDataUrl: string | null;
};

export function TwoFactorSection({
  enabled,
  backupCodeCount,
  canDisable,
}: {
  enabled: boolean;
  backupCodeCount: number;
  canDisable: boolean;
}) {
  const router = useRouter();
  const [setup, setSetup] = useState<SetupData | null>(null);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [disabling, setDisabling] = useState(false);
  const { t } = useI18n();
  const s = t.security;
  const [regenerating, setRegenerating] = useState(false);
  const [pending, startTransition] = useTransition();

  function beginSetup() {
    setSetupError(null);

    startTransition(async () => {
      const result = await startTotpSetupAction();

      if (result.ok) {
        setSetup({ secret: result.secret, qrDataUrl: result.qrDataUrl });
      } else {
        setSetupError(result.message);
      }
    });
  }

  return (
    <section className="a-card" aria-labelledby="tfa">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="tfa" className="c-footer__title">
            {t.authUi.twoFactorTitle}
          </h2>

          <div className="mt-2 flex items-center gap-2">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: enabled ? "#3f8f5c" : "#a8392c" }}
              aria-hidden="true"
            />
            <span className="text-sm" style={{ color: "var(--c-muted)" }}>
              {enabled ? s.enabled : s.disabled}
            </span>
          </div>
        </div>

        {!enabled && !setup && (
          <button
            type="button"
            onClick={beginSetup}
            disabled={pending}
            className="c-btn c-btn--solid px-5! py-2.5! text-[0.6875rem]!"
          >
            {pending ? s.preparing : s.setUp}
          </button>
        )}

        {enabled && canDisable && !disabling && (
          <button
            type="button"
            onClick={() => setDisabling(true)}
            className="c-btn c-btn--ghost px-5! py-2.5! text-[0.6875rem]!"
          >
            {t.common.close}
          </button>
        )}
      </div>

      {setupError && (
        <p className="notice notice--error mt-4" role="alert">
          {setupError}
        </p>
      )}

      {/* ==================================================
          KURULUM
          ================================================== */}
      {setup && (
        <SetupFlow
          secret={setup.secret}
          qrDataUrl={setup.qrDataUrl}
          onDone={() => {
            setSetup(null);
            router.refresh();
          }}
        />
      )}

      {/* ==================================================
          ETKIN DURUM BILGISI
          ================================================== */}
      {enabled && !disabling && !regenerating && (
        <>
          <p
            className="mt-4 text-sm leading-relaxed"
            style={{ color: "var(--c-muted)" }}
          >
            {s.twoFactorOnInfo}
          </p>

          <div
            className="mt-4 rounded-[3px] border p-3.5"
            style={{
              borderColor:
                backupCodeCount <= 2
                  ? "rgba(208,140,42,0.45)"
                  : "var(--c-line)",
            }}
          >
            <p className="text-sm" style={{ color: "var(--c-ink)" }}>
              {s.backupCodesLeft(backupCodeCount)}
            </p>

            {backupCodeCount <= 2 && (
              <p className="mt-1 text-xs" style={{ color: "#d08c2a" }}>
                {s.backupCodesLow}
              </p>
            )}

            <button
              type="button"
              onClick={() => setRegenerating(true)}
              className="c-btn c-btn--ghost mt-3 px-4! py-2! text-[0.6875rem]!"
            >
              {s.regenerateBackupCodes}
            </button>
          </div>
        </>
      )}

      {/* ==================================================
          YEDEK KODLARI YENILE — sifre sorar
          ================================================== */}
      {regenerating && (
        <RegenerateForm
          onCancel={() => setRegenerating(false)}
          onDone={() => {
            setRegenerating(false);
            router.refresh();
          }}
        />
      )}

      {/* ==================================================
          KAPATMA — sifre sorar
          ================================================== */}
      {disabling && (
        <DisableForm
          onCancel={() => setDisabling(false)}
          onDone={() => {
            setDisabling(false);
            router.refresh();
          }}
        />
      )}

      {/* Yonetici hesaplarinda kapatma butonu yok */}
      {enabled && !canDisable && (
        <p className="mt-4 text-xs" style={{ color: "var(--c-muted)" }}>
          {t.twoFactor.adminCannotDisable}
        </p>
      )}
    </section>
  );
}

// ============================================================
//  KURULUM AKISI
// ============================================================

function SetupFlow({
  secret,
  qrDataUrl,
  onDone,
}: {
  secret: string;
  qrDataUrl: string | null;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    confirmTotpSetupAction,
    initial,
  );
  const { t } = useI18n();
  const s = t.security;

  // Yedek kodlar gosterildi — kullanici kaydettigini
  // onaylayana kadar ekranda kalir.
  if (state.status === "success" && state.backupCodes) {
    return <BackupCodes codes={state.backupCodes} onDone={onDone} />;
  }

  return (
    <div className="mt-5 flex flex-col gap-5">
      <ol
        className="flex flex-col gap-2 text-sm leading-relaxed"
        style={{ color: "var(--c-muted)" }}
      >
        <li>{s.setupStep1}</li>
        <li>{s.setupStep2}</li>
        <li>{s.setupStep3}</li>
      </ol>

      <div className="flex flex-wrap items-center gap-5">
        {/*
          QR SUNUCUDA uretildi ve data URI olarak geldi.
          Hicbir harici servise istek gitmiyor; secret
          disari cikmiyor (MADDE 11).
        */}
        {qrDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={qrDataUrl}
            alt={s.qrAlt}
            width={160}
            height={160}
            className="rounded-[3px]"
          />
        ) : (
          <p
            className="text-xs leading-relaxed"
            style={{ color: "var(--c-muted)" }}
          >
            {s.qrFailed}
            <br />
            {s.enterKeyManually}
          </p>
        )}

        <div className="min-w-0">
          <p className="field__label">{s.setupKey}</p>
          <p
            className="mt-1 break-all font-mono text-xs"
            style={{ color: "var(--c-ink)" }}
          >
            {secret}
          </p>
        </div>
      </div>

      <form action={formAction} noValidate className="flex flex-col gap-4">
        {state.status === "error" && (
          <p className="notice notice--error" role="alert">
            {state.message}
          </p>
        )}

        <div className="field">
          <label className="field__label" htmlFor="code">
            {t.authUi.verificationCode}
          </label>
          <input
            id="code"
            name="code"
            className="code-input"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            autoComplete="one-time-code"
            placeholder="000000"
          />
        </div>

        <button
          type="submit"
          disabled={pending}
          className="c-btn c-btn--solid self-start"
          style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
        >
          {pending ? t.authUi.verifying : s.activate}
        </button>
      </form>
    </div>
  );
}

// ============================================================
//  YEDEK KODLAR — bir kez gosterilir
// ============================================================

function BackupCodes({
  codes,
  onDone,
}: {
  codes: string[];
  onDone: () => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const { t } = useI18n();
  const s = t.security;
  const [copied, setCopied] = useState(false);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(codes.join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Pano erisimi reddedilebilir; kodlar zaten ekranda.
    }
  }

  function download() {
    const blob = new Blob(
      [
        `${s.backupFileTitle}\n`,
        `${s.backupFileKeep}\n`,
        `${s.backupFileOnce}\n\n`,
        codes.join("\n"),
      ],
      { type: "text/plain" },
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "telif-eticaret-yedek-kodlar.txt";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mt-5">
      <div
        className="rounded-sm border p-5"
        style={{
          borderColor: "color-mix(in srgb, var(--c-gold) 45%, transparent)",
          background: "color-mix(in srgb, var(--c-gold) 7%, transparent)",
        }}
      >
        <p className="c-footer__title">{s.yourBackupCodes}</p>

        <p
          className="mt-3 text-sm leading-relaxed"
          style={{ color: "var(--c-muted)" }}
        >
          {s.backupOnceBefore}<strong>{s.backupOnceStrong}</strong>{s.backupOnceAfter}
        </p>

        <ul
          className="mt-4 grid grid-cols-2 gap-2 font-mono text-sm"
          style={{ color: "var(--c-ink)" }}
        >
          {codes.map((code) => (
            <li key={code} className="tracking-wider">
              {code}
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={copyAll}
            className="c-btn c-btn--ghost px-4! py-2.5! text-[0.6875rem]!"
          >
            {copied ? t.common.copied : s.copy}
          </button>

          <button
            type="button"
            onClick={download}
            className="c-btn c-btn--ghost px-4! py-2.5! text-[0.6875rem]!"
          >
            {s.download}
          </button>
        </div>
      </div>

      <label className="check mt-5" htmlFor="codes-saved">
        <input
          id="codes-saved"
          type="checkbox"
          className="check__box"
          checked={confirmed}
          onChange={(e) => setConfirmed(e.target.checked)}
        />
        <span className="check__text">
          {s.savedBackupCodes}
        </span>
      </label>

      <button
        type="button"
        onClick={onDone}
        disabled={!confirmed}
        className="c-btn c-btn--solid mt-5"
        style={!confirmed ? { opacity: 0.45, cursor: "not-allowed" } : undefined}
      >
        {s.finish}
      </button>
    </div>
  );
}

// ============================================================
//  KAPATMA FORMU
// ============================================================

function DisableForm({
  onCancel,
  onDone,
}: {
  onCancel: () => void;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    disableTotpAction,
    initial,
  );
  const { t } = useI18n();
  const s = t.security;

  if (state.status === "success") {
    onDone();
  }

  return (
    <form action={formAction} noValidate className="mt-5 flex flex-col gap-4">
      <div
        className="rounded-[3px] border p-3.5"
        style={{
          borderColor: "rgba(168,57,44,0.4)",
          background: "rgba(168,57,44,0.08)",
        }}
      >
        <p className="text-sm leading-relaxed" style={{ color: "#e8a79c" }}>
          {s.disableWarning}
        </p>
      </div>

      {state.status === "error" && (
        <p className="notice notice--error" role="alert">
          {state.message}
        </p>
      )}

      <div className="field">
        <label className="field__label" htmlFor="disable-password">
          {s.yourPassword}
        </label>
        <input
          id="disable-password"
          name="password"
          type="password"
          className="field__input"
          autoComplete="current-password"
          maxLength={128}
          autoFocus
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={pending}
          className="c-btn c-btn--solid"
          style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
        >
          {pending ? s.signingOut : t.common.close}
        </button>

        <button type="button" onClick={onCancel} className="c-btn c-btn--ghost">
          {t.common.cancel}
        </button>
      </div>
    </form>
  );
}
// ============================================================
//  YEDEK KODLARI YENILE FORMU
// ============================================================

function RegenerateForm({
  onCancel,
  onDone,
}: {
  onCancel: () => void;
  onDone: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    regenerateBackupCodesAction,
    initial,
  );
  const { t } = useI18n();
  const s = t.security;

  if (state.status === "success" && state.backupCodes) {
    return <BackupCodes codes={state.backupCodes} onDone={onDone} />;
  }

  return (
    <form action={formAction} noValidate className="mt-5 flex flex-col gap-4">
      <p className="text-sm leading-relaxed" style={{ color: "var(--c-muted)" }}>
        {s.regenerateInfo} <strong>{s.regenerateWarning}</strong>
      </p>

      {state.status === "error" && (
        <p className="notice notice--error" role="alert">
          {state.message}
        </p>
      )}

      <div className="field">
        <label className="field__label" htmlFor="regen-password">
          {s.yourPassword}
        </label>
        <input
          id="regen-password"
          name="password"
          type="password"
          className="field__input"
          autoComplete="current-password"
          maxLength={128}
          autoFocus
        />
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          disabled={pending}
          className="c-btn c-btn--solid"
          style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
        >
          {pending ? s.generating : s.generateNewCodes}
        </button>

        <button type="button" onClick={onCancel} className="c-btn c-btn--ghost">
          {t.common.cancel}
        </button>
      </div>
    </form>
  );
}
