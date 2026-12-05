import { ContentPage } from "@/components/shop/content-page";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";
import { ABOUT_BODY } from "./content";

export async function generateMetadata() {
  const { t } = await getI18n();
  return pageMeta({
    title: t.pages.about.title,
    description: t.pages.about.metaDescription,
    path: "/hakkimizda",
  });
}

// ISR — 1 saatte bir yenilenir (statik içerik)
export const revalidate = 3600;

export default async function HakkimizdaPage() {
  const { locale, t, href } = await getI18n();
  const Body = ABOUT_BODY[locale];

  return (
    <ContentPage title={t.pages.about.title} subtitle={t.pages.about.subtitle}>
      <Body href={href} />
    </ContentPage>
  );
}
