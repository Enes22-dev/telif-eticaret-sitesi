import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@telif-eticaret/core";
import { HouseHeader } from "@/components/shop/house-header";
import { getI18n } from "@/i18n/server";

// KİŞİSEL VERİ — ASLA önbelleğe alınmaz (force-dynamic)
export const dynamic = "force-dynamic";

// ============================================================
//  ÖDEME BAŞARISIZ
//
//  MADDE 21 — Hata SEBEBI GOSTERILMEZ.
//
//  "Kartinizda yeterli bakiye yok", "3DS dogrulamasi
//  basarisiz" gibi ayrintilar kart deneme (card testing)
//  saldirilarina geri bildirim saglar: saldirgan hangi
//  kartin gecerli oldugunu ogrenir.
//
//  Musteri gercek sebebi bankasindan ogrenir; biz yalnizca
//  ne yapabilecegini soyleriz.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.paymentFailed.title,
    robots: { index: false, follow: false },
  };
}

export default async function OdemeBasarisizPage({
  searchParams,
}: {
  searchParams: Promise<{ siparis?: string }>;
}) {
  const { siparis } = await searchParams;
  const [session, { t, href }] = await Promise.all([getSession(), getI18n()]);
  const p = t.paymentFailed;

  return (
    <div className="theme theme-house relative">
      {/* Arka plan gorseli — tum sayfayi kaplar. */}
      <div
        className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/background/background.png')" }}
        aria-hidden="true"
      />

      <HouseHeader isAuthenticated={Boolean(session)} />

      <main className="mx-auto max-w-lg px-4 py-16 text-center sm:px-6 sm:py-24">
        <div
          className="mx-auto flex h-16 w-16 items-center justify-center rounded-full"
          style={{ background: "rgba(168,57,44,0.14)" }}
        >
          <svg
            width="30"
            height="30"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#c0503f"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" />
            <path d="M15 9l-6 6M9 9l6 6" />
          </svg>
        </div>

        <h1
          className="font-display mt-7"
          style={{
            fontSize: "1.75rem",
            fontWeight: 400,
            color: "var(--c-ink)",
          }}
        >
          {p.title}
        </h1>

        <p
          className="mt-4 text-sm leading-relaxed"
          style={{ color: "var(--c-muted)" }}
        >
          {p.description}
        </p>

        {siparis && (
          <p className="mt-3 text-xs" style={{ color: "var(--c-muted)" }}>
            {p.reference(siparis)}
          </p>
        )}

        <div
          className="mt-8 rounded-sm border p-5 text-start"
          style={{
            borderColor: "var(--c-line)",
            background: "var(--c-surface)",
          }}
        >
          <p className="c-footer__title">{p.whatToDo}</p>

          <ul
            className="mt-4 flex flex-col gap-2.5 text-sm leading-relaxed"
            style={{ color: "var(--c-muted)" }}
          >
            <li>{p.tip1}</li>
            <li>{p.tip2}</li>
            <li>{p.tip3}</li>
          </ul>
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href={href("/sepet")} className="c-btn c-btn--solid flex-1">
            {p.retry}
          </Link>
          <Link href={href("/iletisim")} className="c-btn c-btn--ghost flex-1">
            {p.support}
          </Link>
        </div>
      </main>
    </div>
  );
}