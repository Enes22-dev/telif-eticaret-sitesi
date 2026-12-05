import { getPublicSettings, listShippingRates, INTERNATIONAL_RATE_KEY } from "@telif-eticaret/core";
import { countryName } from "@/lib/country-codes";
import { ContentPage } from "@/components/shop/content-page";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";
import { SHIPPING_BODY } from "./content";

// Panelde kargo ucreti degisince en gec bir dakikada yansir.
export const revalidate = 60;

// ============================================================
//  KARGO VE TESLIMAT
//
//  Ucret ve esik degerleri site ayarlarindan gelir.
//  Kargo ucreti degistiginde bu sayfa da kendiliginden
//  guncellenir — iki yerde ayri tutulmuyor.
//
//  Govde metni dile gore ./content.tsx'te.
// ============================================================

export async function generateMetadata() {
  const { t } = await getI18n();
  return pageMeta({
    title: t.pages.shipping.title,
    description: t.pages.shipping.metaDescription,
    path: "/kargo-teslimat",
  });
}

export default async function KargoTeslimatPage() {
  const [s, rates, { locale, t, href, intl }] = await Promise.all([
    getPublicSettings(),
    listShippingRates(),
    getI18n(),
  ]);

  // Ulkeye ozel ucretler alfabetik, "diger tum ulkeler" en sonda.
  const intlRates = rates
    .map((r) => ({
      country: r.country === INTERNATIONAL_RATE_KEY ? null : countryName(r.country, intl),
      fee: r.fee,
      threshold: r.freeShippingThreshold,
    }))
    .sort((a, b) =>
      a.country === null ? 1 : b.country === null ? -1 : a.country.localeCompare(b.country, intl),
    );
  const Body = SHIPPING_BODY[locale];

  return (
    <ContentPage
      title={t.pages.shipping.title}
      subtitle={t.pages.shipping.subtitle}
    >
      <Body
        href={href}
        fee={s.SHIPPING_FEE}
        threshold={s.FREE_SHIPPING_THRESHOLD}
        duration={s.SHIPPING_DURATION}
        intlRates={intlRates}
      />
    </ContentPage>
  );
}
