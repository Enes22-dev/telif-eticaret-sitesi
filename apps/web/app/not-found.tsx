import Link from "next/link";
import { getI18n } from "@/i18n/server";

// ============================================================
//  404 — SAYFA BULUNAMADI
//
//  Next'in Ingilizce varsayilan sayfasi yerine, sitenin
//  kendi dilinde ve temasinda bir ekran. Root layout icinde
//  render edilir; yazi tipleri ve renkler oradan gelir.
// ============================================================

export default async function NotFound() {
  const { t, href } = await getI18n();
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <Link
        href={href("/")}
        className="wordmark text-lg no-underline"
        style={{ color: "var(--color-gold-light)" }}
        aria-label={t.header.homeAria}
      >
        TELIF_ETICARET
      </Link>

      <p
        className="mt-10 text-sm"
        style={{ color: "var(--color-smoke)", letterSpacing: "0.22em" }}
      >
        404
      </p>

      <h1
        className="font-display mt-3"
        style={{
          fontSize: "clamp(1.5rem, 4vw, 2.25rem)",
          fontWeight: 400,
          color: "var(--color-bone)",
        }}
      >
        {t.errorPages.notFoundTitle}
      </h1>

      <p
        className="mt-4 max-w-sm text-sm leading-relaxed"
        style={{ color: "var(--color-smoke)" }}
      >
        {t.errorPages.notFoundText}
      </p>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link href={href("/")} className="btn btn--gold">
          {t.footer.home}
        </Link>
        <Link href={href("/iletisim")} className="btn btn--ink-outline">
          {t.footer.contact}
        </Link>
      </div>
    </main>
  );
}
