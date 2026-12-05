import { LegalPage } from "@/components/shop/legal-page";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";

// ============================================================
//  GIZLILIK POLITIKASI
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
    title: t.pages.privacy.title,
    description: t.pages.privacy.metaDescription,
    path: "/gizlilik",
  });
}

export default async function GizlilikPage() {
  const { t } = await getI18n();
  return (
    <LegalPage
      slug="gizlilik"
      title={t.pages.privacy.title}
      subtitle={t.pages.privacy.subtitle}
    />
  );
}
