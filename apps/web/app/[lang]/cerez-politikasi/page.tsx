import { LegalPage } from "@/components/shop/legal-page";
import { WithdrawConsentButton } from "./withdraw-button";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";

// ============================================================
//  CEREZ POLITIKASI — MADDE 7
//
//  Metin yonetim panelinden (Yasal Metinler) dil bazinda
//  duzenlenir; kayit yoksa varsayilan metin:
//  packages/core/src/legal/defaults.
// ============================================================

// Panelde yapilan duzenleme en gec bir dakikada yansir.
export const revalidate = 60;

export async function generateMetadata() {
  const { t } = await getI18n();
  return pageMeta({
    title: t.pages.cookies.title,
    description: t.pages.cookies.metaDescription,
    path: "/cerez-politikasi",
  });
}

export default async function CerezPolitikasiPage() {
  const { t } = await getI18n();
  return (
    <LegalPage
      slug="cerez-politikasi"
      title={t.pages.cookies.title}
      subtitle={t.pages.cookies.subtitle}
      widgets={{ CEREZ_TERCIH_BUTONU: <WithdrawConsentButton /> }}
    />
  );
}
