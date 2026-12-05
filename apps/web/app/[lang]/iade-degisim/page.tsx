import { getPublicSettings } from "@telif-eticaret/core";
import { ContentPage } from "@/components/shop/content-page";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";
import { RETURNS_BODY } from "./content";

// ISR — 1 saatte bir yenilenir (statik içerik)
export const revalidate = 3600;

// ============================================================
//  IADE VE DEGISIM — MADDE 7
//
//  Cayma hakki YASAL ASGARI 14 GUNDUR. Isletme daha uzun
//  sure tanibilir, ama kisaltamaz.
//
//  Sure site ayarlarindan gelir; ayar bos ise 14 gun
//  varsayilir — yasal asgarinin altina DUSMEZ.
//
//  Govde metni dile gore ./content.tsx'te.
// ============================================================

export async function generateMetadata() {
  const { t } = await getI18n();
  return pageMeta({
    title: t.pages.returns.title,
    description: t.pages.returns.metaDescription,
    path: "/iade-degisim",
  });
}

export default async function IadeDegisimPage() {
  const [s, { locale, t, href }] = await Promise.all([
    getPublicSettings(),
    getI18n(),
  ]);

  const parsed = Number.parseInt(s.RETURN_PERIOD_DAYS ?? "", 10);
  const days = Number.isFinite(parsed) && parsed >= 14 ? parsed : 14;

  const Body = RETURNS_BODY[locale];

  return (
    <ContentPage title={t.pages.returns.title} subtitle={t.pages.returns.subtitle}>
      <Body href={href} days={days} />
    </ContentPage>
  );
}
