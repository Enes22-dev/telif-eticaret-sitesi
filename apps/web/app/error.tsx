"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useI18n } from "@/i18n/client";

// ============================================================
//  HATA SINIRI — MADDE 21
//  Stack trace / hata detayi ASLA kullaniciya gosterilmez.
//  error.digest ile sunucu loglarindan eslestirilebilir.
// ============================================================

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const { t, href } = useI18n();
  useEffect(() => {
    // Detay disariya sizmayacak sekilde sadece loglanir.
    console.error("[error-boundary]", error.digest ?? error.message);
  }, [error]);

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <span
        className="wordmark text-lg"
        style={{ color: "var(--color-gold-light)" }}
      >
        TELIF_ETICARET
      </span>

      <h1
        className="font-display mt-10"
        style={{
          fontSize: "clamp(1.5rem, 4vw, 2.25rem)",
          fontWeight: 400,
          color: "var(--color-bone)",
        }}
      >
        {t.errorPages.errorTitle}
      </h1>

      <p
        className="mt-4 max-w-sm text-sm leading-relaxed"
        style={{ color: "var(--color-smoke)" }}
      >
        {t.errorPages.errorText}
      </p>

      {error.digest && (
        <p className="mt-3 text-xs" style={{ color: "var(--color-smoke)" }}>
          {t.errorPages.errorCode(error.digest)}
        </p>
      )}

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => reset()} className="btn btn--gold">
          {t.paymentFailed.retry}
        </button>
        <Link href={href("/")} className="btn btn--ink-outline">
          {t.footer.home}
        </Link>
      </div>
    </main>
  );
}
