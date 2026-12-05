import Link from "next/link";
import { getSession } from "@telif-eticaret/core";
import { HouseHeader } from "@/components/shop/house-header";
import { getI18n } from "@/i18n/server";

// ============================================================
//  ICERIK SAYFASI KABUGU
//
//  Hakkimizda, KVKK, sozlesme gibi metin sayfalari icin.
//  Arka plan gorseli cok soluk: atmosfer verir ama
//  okunabilirligi bozmaz.
// ============================================================

export async function ContentPage({
  title,
  subtitle,
  updatedAt,
  legal = false,
  legalFallback = false,
  children,
}: {
  title: string;
  subtitle?: string;
  /** Yasal metinlerde son guncelleme tarihi gosterilir. */
  updatedAt?: string;
  /**
   * Yasal metin (KVKK, sozlesme, politika). Metinler panelden
   * dil bazinda duzenlenir (bkz. legal-page.tsx). Turkce
   * disindaki dillerde ustte "farklilik halinde Turkce metin
   * esastir" notu gosterilir.
   */
  legal?: boolean;
  /**
   * Istenen dilde ceviri YOK, Turkce metin gosteriliyor —
   * not "yalnizca Turkce yayimlanir" olur ve govde lang="tr".
   */
  legalFallback?: boolean;
  children: React.ReactNode;
}) {
  const [session, { locale, t, href }] = await Promise.all([
    getSession(),
    getI18n(),
  ]);

  return (
    <div className="theme theme-house relative">
      <div className="page-bg" aria-hidden="true" />

      <div className="relative z-10">
        <HouseHeader isAuthenticated={Boolean(session)} />

        <main className="mx-auto max-w-250 px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
          <header>
            <h1 className="c-section-title">{title}</h1>
            <div className="c-flourish" aria-hidden="true" />

            {subtitle && (
              <p
                className="mt-5 max-w-2xl text-sm leading-relaxed sm:text-base"
                style={{ color: "var(--c-muted)" }}
              >
                {subtitle}
              </p>
            )}

            {updatedAt && (
              <p className="mt-4 text-xs" style={{ color: "var(--c-muted)" }}>
                {t.consent.lastUpdated}
                {updatedAt}
              </p>
            )}
          </header>

          {legal && locale !== "tr" && (
            <p
              className="notice mt-8 text-sm leading-relaxed"
              lang={locale}
              style={{
                border: "1px solid var(--c-line)",
                background: "var(--c-surface)",
                padding: "0.875rem 1rem",
                borderRadius: "3px",
                color: "var(--c-ink)",
              }}
            >
              {legalFallback
                ? t.legal.turkishOnlyNotice
                : t.legal.translationNotice}
            </p>
          )}

          {/*
            Ceviri yoksa Turkce metin gosterilir: lang="tr" ekran
            okuyucunun dogru telaffuz etmesi ve tarayicinin ceviri
            onerisi icin gerekli. Arapca sayfada Turkce metin soldan saga.
          */}
          <div
            className="prose mt-10"
            {...(legal && legalFallback && locale !== "tr" ? { lang: "tr", dir: "ltr" } : {})}
          >
            {children}
          </div>

          <div
            className="mt-14 border-t pt-6"
            style={{ borderColor: "var(--c-line)" }}
          >
            <Link href={href("/")} className="link-muted">
              <span aria-hidden="true" className="dir-arrow">←</span>{" "}
              {t.collection.backToHome}
            </Link>
          </div>
        </main>
      </div>
    </div>
  );
}