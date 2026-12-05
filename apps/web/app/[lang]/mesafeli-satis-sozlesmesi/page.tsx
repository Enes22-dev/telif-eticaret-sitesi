import { LegalPage } from "@/components/shop/legal-page";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";

// ============================================================
//  MESAFELI SATIS SOZLESMESI — MADDE 7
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
    title: t.pages.distanceSales.title,
    description: t.pages.distanceSales.metaDescription,
    path: "/mesafeli-satis-sozlesmesi",
  });
}

export default async function MesafeliSatisPage() {
  const { t } = await getI18n();
  return (
    <LegalPage
      slug="mesafeli-satis-sozlesmesi"
      title={t.pages.distanceSales.title}
      subtitle={t.pages.distanceSales.subtitle}
    />
  );
}
