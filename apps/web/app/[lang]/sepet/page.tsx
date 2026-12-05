import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@telif-eticaret/core";
import { getCartWithDiscount } from "./coupon-actions";
import { HouseHeader } from "@/components/shop/house-header";
import { CartClient } from "./cart-client";
import { getI18n } from "@/i18n/server";
import { countryOptions, isSupportedCountry } from "@/lib/country-codes";

// KİŞİSEL VERİ — ASLA önbelleğe alınmaz (force-dynamic)
export const dynamic = "force-dynamic";

// ============================================================
//  SEPET SAYFASI
//
//  MADDE 16.1 — Misafir sepeti YOK. Oturum zorunlu.
//  Bu bilincli bir karar: sepet kullaniciya bagli tutuluyor,
//  cerezde saklanmiyor. Cerezde saklansaydi fiyat ve urun
//  bilgisi istemci tarafinda tasinir, manipulasyona acilirdi.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.cart.title,
    robots: { index: false, follow: false },
  };
}

export default async function SepetPage({
  searchParams,
}: {
  searchParams: Promise<{ ulke?: string | string[] }>;
}) {
  const [session, { t, href, intl }, { ulke }] = await Promise.all([
    getSession(),
    getI18n(),
    searchParams,
  ]);

  if (!session) {
    // Giris sonrasi sepete geri donus.
    redirect(`${href("/giris")}?donus=${href("/sepet")}`);
  }

  // TAHMINI kargo ulkesi — yalnizca GOSTERIM. Adresten gelir;
  // gecersiz/izin disi deger (dizi, uzun metin, bilinmeyen kod)
  // YOK SAYILIR ve varsayilan adresin ulkesine dusulur. Siparis
  // tutari her durumda createOrder'da ADRESTEN yeniden hesaplanir.
  const requested =
    typeof ulke === "string" && ulke.length === 2 && isSupportedCountry(ulke.toUpperCase())
      ? ulke.toUpperCase()
      : undefined;

  const cart = await getCartWithDiscount(requested);

  return (
    <div className="theme theme-house">
      <HouseHeader isAuthenticated />

      <main className="mx-auto max-w-350 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <h1 className="c-section-title">{t.cart.title}</h1>
        <div className="c-flourish" aria-hidden="true" />

        {cart.lines.length > 0 && (
          <p className="mt-4 text-sm" style={{ color: "var(--c-muted)" }}>
            {t.common.productCount(cart.itemCount)}
          </p>
        )}

        <div className="mt-8">
          <CartClient cart={cart} countries={countryOptions(intl)} />
        </div>
      </main>
    </div>
  );
}