"use client";

import { useCallback, useEffect, useRef, useState, useActionState } from "react";
import {
  requestDataExportAction,
  deleteAccountAction,
  type KvkkState,
} from "./actions";
import { useI18n } from "@/i18n/client";
import { StepUpPrompt } from "@/components/account/step-up-prompt";

// ============================================================
//  GIZLILIK — MADDE 15
//
//  Iki yasal hak, iki farkli risk profili:
//
//  VERI INDIRME: eksiksiz kisisel veri dokumu uretir.
//  Calinmis bir oturum tek tikla bu dosyayi alamamali.
//
//  HESAP SILME: geri alinamaz. Hem step-up hem acik
//  onay metni isteniyor — iki bagimsiz engel.
// ============================================================

const initial: KvkkState = { status: "idle" };

export function PrivacyClient() {
  return (
    <div className="flex flex-col gap-6">
      <ExportSection />
      <DeleteSection />
    </div>
  );
}

// ============================================================
//  VERILERIMI INDIR
// ============================================================

function ExportSection() {
  const { t } = useI18n();
  const p = t.privacy;
  const [stage, setStage] = useState<"idle" | "stepup">("idle");
  const formRef = useRef<HTMLFormElement>(null);
  const hasShownStepUpRef = useRef(false);

  const [state, formAction, pending] = useActionState(
    requestDataExportAction,
    initial,
  );

  // Sunucu step-up isterse o ekrana gecilir.
  // Render sirasinda DEGIL, effect icinde.
  useEffect(() => {
    if (state.status === "error" && state.needsStepUp && !hasShownStepUpRef.current) {
      hasShownStepUpRef.current = true;
      setStage("stepup");
    } else if (state.status !== "error" || !state.needsStepUp) {
      hasShownStepUpRef.current = false;
    }
  }, [state]);

  /*
    Step-up gectikten sonra formu gonderiyoruz.

    useCallback: StepUpPrompt'un effect bagimliligi bu
    fonksiyon. Her render'da yeni referans uretilirse
    effect surekli yeniden calisir ve sonsuz donguye girer.
  */
  const handleVerified = useCallback(() => {
    setStage("idle");
    formRef.current?.requestSubmit();
  }, []);

  const handleCancel = useCallback(() => setStage("idle"), []);

  return (
    <section className="a-card" aria-labelledby="veri-indir">
      <h2 id="veri-indir" className="c-footer__title">
        {p.exportTitle}
      </h2>

      <p
        className="mt-3 text-sm leading-relaxed"
        style={{ color: "var(--c-muted)" }}
      >
        {p.exportIntro}
      </p>

      {state.status === "success" && state.downloadUrl && (
        <div
          className="mt-5 rounded-[3px] border p-4"
          style={{
            borderColor: "color-mix(in srgb, var(--c-accent) 45%, transparent)",
            background: "color-mix(in srgb, var(--c-accent) 8%, transparent)",
          }}
        >
          <p className="text-sm" style={{ color: "var(--c-accent)" }}>
            {state.message}
          </p>

          <a
            href={state.downloadUrl}
            className="c-btn c-btn--solid mt-4"
            download
            rel="noopener noreferrer"
          >
            {p.downloadFile}
          </a>
        </div>
      )}

      {state.status === "error" && !state.needsStepUp && (
        <p className="notice notice--error mt-5" role="alert">
          {state.message}
        </p>
      )}

      {stage === "idle" && state.status !== "success" && (
        <button
          type="button"
          onClick={() => setStage("stepup")}
          className="c-btn c-btn--ghost mt-5"
        >
          {p.exportTitle}
        </button>
      )}

      {stage === "stepup" && (
        <div className="mt-5">
          <StepUpPrompt
            title={t.security.verifyIdentity}
            description={p.exportStepUp}
            onVerified={handleVerified}
            onCancel={handleCancel}
          />
        </div>
      )}

      {/* Step-up sonrasi tetiklenen gizli form */}
      <form ref={formRef} action={formAction} className="hidden">
        <button type="submit" disabled={pending} />
      </form>

      <p
        className="mt-5 text-xs leading-relaxed"
        style={{ color: "var(--c-muted)" }}
      >
        {p.exportLimitInfo}
      </p>
    </section>
  );
}

// ============================================================
//  HESABIMI SIL
// ============================================================


function DeleteSection() {
  const { t } = useI18n();
  const p = t.privacy;
  const confirmText = p.confirmPhrase;
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState<"form" | "stepup">("form");
  const [confirmation, setConfirmation] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  const [state, formAction, pending] = useActionState(
    deleteAccountAction,
    initial,
  );

  useEffect(() => {
    if (state.status === "error" && state.needsStepUp) {
      const timer = setTimeout(() => {
        setStage("stepup");
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [state]);

  const handleVerified = useCallback(() => {
    formRef.current?.requestSubmit();
  }, []);

  const handleCancel = useCallback(() => {
    setStage("form");
    setOpen(false);
  }, []);

  const canSubmit = confirmation === confirmText;

  return (
    <section
      className="rounded-sm border p-5"
      style={{
        borderColor: "rgba(168,57,44,0.4)",
        background: "rgba(168,57,44,0.06)",
      }}
      aria-labelledby="hesap-sil"
    >
      <h2 id="hesap-sil" className="c-footer__title" style={{ color: "#d97a6c" }}>
        {p.deleteTitle}
      </h2>

      <p
        className="mt-3 text-sm leading-relaxed"
        style={{ color: "var(--c-muted)" }}
      >
        {`${p.deleteIntro} `}
        <strong style={{ color: "#e8a79c" }}>{p.irreversible}</strong>.
      </p>

      {/*
        MADDE 15.2 — Anonimlestirme, fiziksel silme DEGIL.
        Kullanici bunu bilmeli: vergi mevzuati siparis ve
        fatura kayitlarinin saklanmasini ZORUNLU kiliyor.
      */}
      <p
        className="mt-3 text-xs leading-relaxed"
        style={{ color: "var(--c-muted)" }}
      >
        {p.legalRetention}
      </p>

      {state.status === "error" && !state.needsStepUp && (
        <p className="notice notice--error mt-5" role="alert">
          {state.message}
        </p>
      )}

      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="c-btn c-btn--ghost mt-5"
          style={{ borderColor: "rgba(168,57,44,0.5)", color: "#d97a6c" }}
        >
          {p.wantToDelete}
        </button>
      ) : stage === "stepup" ? (
        <div className="mt-5">
          <StepUpPrompt
            title={t.security.verifyIdentity}
            description={p.deleteStepUp}
            onVerified={handleVerified}
            onCancel={handleCancel}
          />
        </div>
      ) : null}

      {/* Form her zaman DOM'da: step-up sonrasi
          requestSubmit ile tetiklenebilmeli. */}
      <form
        ref={formRef}
        action={formAction}
        noValidate
        className={open && stage === "form" ? "mt-5 flex flex-col gap-4" : "hidden"}
      >
        <div className="field">
          <label className="field__label" htmlFor="confirmation">
            {p.typeToConfirm(confirmText)}
          </label>
          <input
            id="confirmation"
            name="confirmation"
            className="field__input"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            autoComplete="off"
            maxLength={20}
          />
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={pending || !canSubmit}
            className="c-btn c-btn--solid"
            style={{
              background: canSubmit ? "#a8392c" : undefined,
              borderColor: canSubmit ? "#a8392c" : undefined,
              color: "#fff",
              opacity: pending || !canSubmit ? 0.45 : 1,
              cursor: pending || !canSubmit ? "not-allowed" : "pointer",
            }}
          >
            {pending ? p.deleting : p.deletePermanently}
          </button>

          <button
            type="button"
            onClick={() => {
              setOpen(false);
              setConfirmation("");
            }}
            className="c-btn c-btn--ghost"
          >
            {t.common.cancel}
          </button>
        </div>
      </form>
    </section>
  );
}