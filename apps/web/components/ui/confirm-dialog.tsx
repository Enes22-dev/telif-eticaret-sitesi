"use client";

import { useEffect, useRef } from "react";
import { useI18n } from "@/i18n/client";

// ============================================================
//  ONAY MODALI
//
//  Geri alinamaz islemler icin: silme, iptal, iade.
//
//  NE ZAMAN KULLANILMAZ:
//  Satir ici onay mumkunse o tercih edilir — modal baglami
//  koparir, kullanici neyi sildigini goremez. Adres silmede
//  satir ici onay kullaniyoruz.
//
//  Modal, baglamin kaybolmasinin sorun olmadigi ve islemin
//  ciddi oldugu durumlar icin.
// ============================================================

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  danger = false,
  pending = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Yikici islem: onay butonu kirmizi olur. */
  danger?: boolean;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const { t } = useI18n();
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;

    /*
      Odak VAZGEC butonuna gider, onaya degil.

      Modal acilir acilmaz Enter'a basan biri islemi
      yanlislikla onaylamamali. Yikici islemde varsayilan
      her zaman guvenli secenek olmali.
    */
    cancelRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onCancel();
    }

    document.addEventListener("keydown", onKeyDown);

    // Arka plan kaydirmasi kilitlenir.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [open, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center p-4"
      style={{ background: "rgba(10,9,8,0.7)" }}
      onClick={onCancel}
      role="presentation"
    >
      <div
        className="w-full max-w-104 rounded-sm border p-6"
        style={{
          borderColor: danger ? "rgba(168,57,44,0.5)" : "var(--c-line)",
          background: "var(--c-surface)",
          boxShadow: "0 32px 64px -24px rgba(0,0,0,0.9)",
        }}
        // Ic tiklama modali kapatmasin.
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-desc"
      >
        <h2
          id="confirm-title"
          className="font-display"
          style={{
            fontSize: "1.25rem",
            fontWeight: 400,
            color: danger ? "#e8a79c" : "var(--c-ink)",
          }}
        >
          {title}
        </h2>

        <p
          id="confirm-desc"
          className="mt-3 text-sm leading-relaxed"
          style={{ color: "var(--c-muted)" }}
        >
          {description}
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onConfirm}
            disabled={pending}
            className="c-btn c-btn--solid flex-1"
            style={{
              background: danger ? "#a8392c" : undefined,
              borderColor: danger ? "#a8392c" : undefined,
              color: danger ? "#fff" : undefined,
              opacity: pending ? 0.6 : 1,
              cursor: pending ? "wait" : "pointer",
            }}
          >
            {pending ? t.common.processing : (confirmLabel ?? t.common.confirm)}
          </button>

          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="c-btn c-btn--ghost flex-1"
          >
            {cancelLabel ?? t.common.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}