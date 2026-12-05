"use client";

import { useState } from "react";
import { useI18n } from "@/i18n/client";

// ============================================================
//  KOPYALAMA BUTONU
//
//  Siparis numarasi ve IBAN icin. Elle yazmak hataya acik;
//  IBAN'da bir hane yanlis olursa para baska hesaba gider.
// ============================================================

export function CopyButton({
  value,
  label,
}: {
  value: string;
  label: string;
}) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Pano erisimi reddedilebilir (HTTPS yok, izin yok).
      // Sessizce geciyoruz — deger zaten ekranda gorunuyor
      // ve elle secilebilir.
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="c-iconbtn h-8! w-8!"
      aria-label={label}
      title={copied ? t.common.copied : label}
    >
      {copied ? (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--c-accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 6 9 17l-5-5" />
        </svg>
      ) : (
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="9" y="9" width="12" height="12" rx="2" />
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
      )}

      {/* Ekran okuyucuya durum bildirimi */}
      <span className="sr-only" role="status">
        {copied ? t.common.copied : ""}
      </span>
    </button>
  );
}