import { getAtelierOptions, getSession, getCartItemCount } from "@telif-eticaret/core";
import { CollectionHeader } from "@/components/collection/collection-header";
import { CollectionFooter } from "@/components/collection/collection-footer";
import { AtolyeStudio } from "./studio";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";

// ============================================================
//  ATOLYE — NARGILENI TASARLA
//
//  Parcalar veritabanindan gelir. Yonetici panelden bir
//  parca ekledinde burada kendiliginden gorunur; kodda
//  liste tutulmuyor.
//
//  Arka plan digerlerinden FARKLI: kendi gorseli var.
// ============================================================

export async function generateMetadata() {
  const { t } = await getI18n();
  return pageMeta({
    title: t.atelier.metaTitle,
    description: t.atelier.metaDescription,
    path: "/atolye",
  });
}

export default async function AtolyePage() {
  const { locale, t } = await getI18n();
  const [options, session] = await Promise.all([
    getAtelierOptions(locale),
    getSession(),
  ]);

  const cartCount = session ? await getCartItemCount(session.user.id) : 0;

  return (
    <div className="theme theme-atolye relative">
      {/* Atolyeye ozel arka plan — genel page-bg DEGIL. */}
      <div
        className="fixed inset-0 bg-cover bg-center opacity-[0.16]"
        style={{ backgroundImage: "url('/atolye/background.png')" }}
        aria-hidden="true"
      />

      <div className="relative z-10">
        <CollectionHeader
          brandName={t.atelier.brand}
          slug="atolye"
          isAuthenticated={Boolean(session)}
          cartCount={cartCount}
          // Atolye bir Collection kaydi degil; /koleksiyon/atolye
          // yok ve baslige tiklayinca 404'e dusuyordu.
          brandHref={null}
        />

        <main className="mx-auto max-w-350 px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
          <header className="mb-8">
            <h1 className="c-section-title">{t.atelier.heading}</h1>
            <div className="c-flourish" aria-hidden="true" />

            <p
              className="mt-4 max-w-136 text-sm leading-relaxed"
              style={{ color: "var(--c-muted)" }}
            >
              {t.atelier.intro}
            </p>
          </header>

          <AtolyeStudio options={options} />
        </main>

        <CollectionFooter
          brandName={t.atelier.brand}
          tagline={t.atelier.tagline}
        />
      </div>
    </div>
  );
}