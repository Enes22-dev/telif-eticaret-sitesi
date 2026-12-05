import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Prisma } from "@telif-eticaret/db";
import {
  getSession,
  validateCartForCheckout,
  getPublicSettings,
  getShippingRule,
  applyShippingRule,
} from "@telif-eticaret/core";
import { getCartWithDiscount } from "@/app/[lang]/sepet/coupon-actions";
import { listMyAddresses } from "@/app/[lang]/hesabim/actions";
import { HouseHeader } from "@/components/shop/house-header";
import { CheckoutForm } from "./checkout-form";
import { getI18n } from "@/i18n/server";
import { countryName } from "@/lib/country-codes";

// KİŞİSEL VERİ — ASLA önbelleğe alınmaz (force-dynamic)
export const dynamic = "force-dynamic";

// ============================================================
//  ÖDEME SAYFASI
//
//  MADDE 4.2 — Sepet BURADA da dogrulanir. Musteri sepeti
//  actiktan sonra stok tukenmis, urun yayindan kalkmis
//  veya kupon gecersizlesmis olabilir.
//
//  Sepet sayfasindaki kontrol UX'tir; asil kontrol burada
//  ve createOrder icinde tekrarlanir.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.checkout.title,
    robots: { index: false, follow: false },
  };
}

export default async function OdemePage() {
  const [session, { t, href, intl }] = await Promise.all([getSession(), getI18n()]);

  if (!session) redirect(`${href("/giris")}?donus=${href("/odeme")}`);

  // Sepette sorun varsa odemeye girilmez.
  const check = await validateCartForCheckout(session.user.id);
  if (!check.ok) redirect(href("/sepet"));

  const [cart, addresses, settings] = await Promise.all([
    getCartWithDiscount(),
    listMyAddresses(),
    getPublicSettings(),
  ]);

  // Kargo ULKEYE GORE degisir (yurt disi teslimat acik). Her
  // adres ulkesi icin ozet burada hesaplanir; form secilen
  // adresinkini gosterir. Siparis tutari yine de createOrder'da
  // adresten YENIDEN hesaplanir — buradaki yalnizca gosterim.
  const discounted = new Prisma.Decimal(cart.subtotal).sub(cart.discount);
  const countries = [...new Set(addresses.map((a) => a.country))];
  const shippingByCountry = Object.fromEntries(
    await Promise.all(
      countries.map(async (country) => {
        const { fee } = applyShippingRule(await getShippingRule(country), discounted);
        return [
          country,
          { shippingFee: fee.toFixed(2), grandTotal: discounted.add(fee).toFixed(2) },
        ] as const;
      }),
    ),
  );

  // Banka bilgileri site ayarlarindan gelir; koda gomulmez.
  const bankInfo =
    settings.BANK_IBAN && settings.BANK_ACCOUNT_NAME
      ? {
          iban: settings.BANK_IBAN,
          accountName: settings.BANK_ACCOUNT_NAME,
        }
      : null;

  return (
    <div className="theme theme-house relative">
      {/*
        Arka plan gorseli — TUM SAYFAYI kaplar, header dahil.
        fixed: <main> icine hapsolmaz, viewport'a gore
        konumlanir. Header'in ustune gecmesin diye z-index
        header'dan DUSUK tutuluyor (-z-10 degil, kok
        sarmalayicida negatif z ve header dogal akista).
      */}
      <div
        className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/background/background.png')" }}
        aria-hidden="true"
      />

      {/* minimal: odeme akisinda gezinme gizlenir.
          Kullanicinin isi belli, dikkat dagitmiyoruz. */}
      <HouseHeader isAuthenticated minimal />

      <main className="mx-auto max-w-350 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <h1 className="c-section-title">{t.checkout.title}</h1>
        <div className="c-flourish" aria-hidden="true" />

        <div className="mt-8">
          <CheckoutForm
            cart={cart}
            addresses={addresses.map((a: (typeof addresses)[number]) => ({
              id: a.id,
              title: a.title,
              fullName: a.fullName,
              phone: a.phone,
              city: a.city,
              country: a.country,
              countryName: a.country === "TR" ? null : countryName(a.country, intl),
              district: a.district,
              neighborhood: a.neighborhood,
              fullAddress: a.fullAddress,
              isDefault: a.isDefault,
            }))}
            bankInfo={bankInfo}
            shippingByCountry={shippingByCountry}
          />
        </div>
      </main>
    </div>
  );
}