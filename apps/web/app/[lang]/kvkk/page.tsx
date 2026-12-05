import { LegalPage } from "@/components/shop/legal-page";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";

// ============================================================
//  KVKK AYDINLATMA METNI — MADDE 7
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
    title: t.pages.kvkk.title,
    description: t.pages.kvkk.metaDescription,
    path: "/kvkk",
  });
}

export default async function KvkkPage() {
  const { t } = await getI18n();
  return (
    <LegalPage
      slug="kvkk"
      title={t.pages.kvkk.title}
      subtitle={t.pages.kvkk.subtitle}
    />
  );
}
