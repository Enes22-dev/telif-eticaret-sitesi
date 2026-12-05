import Link from "next/link";
import { HouseHeader } from "@/components/shop/house-header";

// ============================================================
//  404 — SAYFA BULUNAMADI
//
//  Oturum durumu OKUNMUYOR: 404 sayfasi cok sik render
//  edilir (bot taramalari, bozuk baglantilar) ve her
//  seferinde veritabanina gitmek gereksiz yuk olur.
//
//  Header misafir halinde gosteriliyor — kullanicinin
//  buradaki tek isi bir cikis yolu bulmak.
// ============================================================

export default function NotFound() {
  return (
    <div className="theme theme-house relative">
      <div className="page-bg" aria-hidden="true" />

      <div className="relative z-10 flex min-h-dvh flex-col">
        <HouseHeader isAuthenticated={false} />

        <main className="mx-auto flex max-w-lg flex-1 flex-col items-center justify-center px-4 py-16 text-center sm:px-6">
          <p
            className="font-display"
            style={{
              fontSize: "clamp(3.5rem, 12vw, 6rem)",
              fontWeight: 300,
              lineHeight: 1,
              letterSpacing: "0.08em",
              color: "var(--c-accent)",
            }}
          >
            404
          </p>

          <div className="c-flourish mx-auto w-fit" aria-hidden="true" />

          <h1
            className="font-display mt-6"
            style={{
              fontSize: "1.5rem",
              fontWeight: 400,
              color: "var(--c-ink)",
            }}
          >
            Sayfa bulunamadı
          </h1>

          <p
            className="mt-4 text-sm leading-relaxed"
            style={{ color: "var(--c-muted)" }}
          >
            Aradığınız sayfa taşınmış, kaldırılmış veya hiç var olmamış
            olabilir.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/" className="c-btn c-btn--solid">
              Ana sayfaya dön
            </Link>
            <Link href="/iletisim" className="c-btn c-btn--ghost">
              Yardım al
            </Link>
          </div>

          <nav className="mt-12 flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <Link href="/koleksiyon/telif-eticaret" className="link-muted">
              TELIF_ETICARET
            </Link>
            <Link href="/koleksiyon/demo-klasik" className="link-muted">
              demo-klasik
            </Link>
            <Link href="/koleksiyon/shishastar" className="link-muted">
              demo-modern
            </Link>
            <Link href="/koleksiyon/demo-sade" className="link-muted">
              demo-sade
            </Link>
            <Link href="/siparis-takip" className="link-muted">
              Sipariş takibi
            </Link>
          </nav>
        </main>
      </div>
    </div>
  );
}