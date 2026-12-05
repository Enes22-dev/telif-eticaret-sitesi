import type { Metadata } from "next";
import { localizedSeo } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/i18n/server";
import {
  getCategoryMarket,
  getSession,
  getCartItemCount,
  pageHref,
} from "@telif-eticaret/core";
import { CollectionHeader } from "@/components/collection/collection-header";
import { ProductCard } from "@/components/collection/product-card";
import { CollectionFooter } from "@/components/collection/collection-footer";

export const revalidate = 300;

// ============================================================
//  KATEGORI MAGAZASI — /koleksiyon/<sayfa>/<kategori>
//
//  Musteri akisinin son adimi:
//
//      Sayfa  →  Kategorilerimiz  →  BU SAYFA
//
//  SAYFA IZOLASYONU
//
//  Adres iki parca tasiyor ve IKISI BIRLIKTE cozuluyor.
//  "demo-sade/nargile" ile "telif-eticaret/nargile" farkli kategorilerdir;
//  getCategoryMarket kategoriyi (collectionId, slug) cifti ile
//  bulur, sonra urunleri yalnizca categoryId ile filtreler.
//  Baska bir sayfanin urununun buraya sizmasi mumkun degil.
//
//  ADRES CAKISMASI
//
//  Bu dinamik parca, ayni seviyedeki sabit /urunler sayfasiyla
//  yan yana duruyor. Next.js sabit parcayi once eslestirdigi
//  icin "urunler" adli bir kategori asla acilamazdi; bu yuzden
//  o slug yonetim panelinde bastan reddediliyor
//  (RESERVED_CATEGORY_SLUGS).
// ============================================================

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; kategori: string }>;
}): Promise<Metadata> {
  const { slug, kategori } = await params;
  const { locale, t } = await getI18n();
  const seo = await localizedSeo(`/koleksiyon/${slug}/${kategori}`);
  const market = await getCategoryMarket(slug, kategori, 1, locale);

  if (!market) {
    return { title: t.collection.categoryNotFound, robots: { index: false, follow: false } };
  }

  return {
    title: `${market.category.name} — ${market.page.name}`,
    description:
      market.category.description ??
      t.collection.categoryMetaDescription(market.page.name, market.category.name),
    alternates: seo.alternates,
    openGraph: {
      type: "website",
      siteName: "(Telif)-ETicaret-Sitesi",
      url: seo.url,
      locale: seo.ogLocale,
      alternateLocale: seo.ogAlternateLocale,
      title: `${market.category.name} — ${market.page.name}`,
      images: market.category.imageUrl ? [market.category.imageUrl] : undefined,
    },
  };
}

export default async function KategoriPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; kategori: string }>;
  searchParams: Promise<{ sayfa?: string }>;
}) {
  const { slug, kategori } = await params;
  const { sayfa } = await searchParams;

  // URL'den gelen bozuk bir deger sayfayi kirmamali; gecersizse
  // ilk sayfaya duseriz. Ust sinir sunucu tarafinda uygulanir.
  const parsed = Number.parseInt(sayfa ?? "1", 10);
  const currentPage = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;

  const { locale, t, href: localize } = await getI18n();
  const market = await getCategoryMarket(slug, kategori, currentPage, locale);
  if (!market) notFound();

  const session = await getSession();
  const cartCount = session ? await getCartItemCount(session.user.id) : 0;

  const backHref = localize(pageHref(market.page.slug));

  /** Sayfalama baglantisi. */
  function href(next: number): string {
    return localize(pageUrl(next));
  }

  function pageUrl(next: number): string {
    return next <= 1
      ? `/koleksiyon/${market!.page.slug}/${market!.category.slug}`
      : `/koleksiyon/${market!.page.slug}/${market!.category.slug}?sayfa=${next}`;
  }

  return (
    <div className={`theme ${market.page.theme}`}>
      <CollectionHeader
        brandName={market.page.name}
        slug={market.page.slug}
        isAuthenticated={Boolean(session)}
        cartCount={cartCount}
      />

      <main className="mx-auto max-w-350 px-4 pb-16 sm:px-6 lg:px-8">
        {/* ==================================================
            GERI DON — dokuman 19

            Musteriyi SAYFANIN KENDISINE gonderir, genel siteye
            veya tarayici gecmisine DEGIL. router.back() kullanan
            bir buton, musteri buraya arama motorundan geldiyse
            onu siteden tamamen disari atardi.
            ================================================== */}
        <nav className="pt-5 sm:pt-7" aria-label={t.common.inPageNav}>
          <Link href={backHref} className="back-link">
            <span aria-hidden="true" className="dir-arrow">←</span>
            {t.common.back}
          </Link>
        </nav>

        {/* ==================================================
            BASLIK
            ================================================== */}
        <header className="mt-5 sm:mt-7">
          {/* Kirinti izi: musteri hangi markanin hangi
              kategorisinde oldugunu tek bakista gorsun. */}
          <p
            className="text-xs uppercase tracking-[0.18em]"
            style={{ color: "var(--c-muted)" }}
          >
            <Link
              href={backHref}
              className="no-underline"
              style={{ color: "inherit" }}
            >
              {market.page.name}
            </Link>
            <span aria-hidden="true"> / </span>
            <span>{market.category.name}</span>
          </p>

          <h1 className="c-section-title mt-2">{market.category.name}</h1>
          <div className="c-flourish" aria-hidden="true" />

          {market.category.description && (
            // whitespace-pre-line + break-words: aciklama simdi
            // urun aciklamasiyla ayni sinira (50.000 karakter)
            // sahip — bosluksuz uzun bir dizi olmadan satir
            // sonuna gelmiyor, sayfayi yatay tasiriyordu
            // (bkz. urun/[slug]/page.tsx ayni yorum).
            <p
              className="mt-4 max-w-2xl whitespace-pre-line break-words text-sm leading-relaxed"
              style={{ color: "var(--c-muted)" }}
            >
              {market.category.description}
            </p>
          )}

          <p className="mt-3 text-xs" style={{ color: "var(--c-muted)" }}>
            {t.common.productCount(market.total)}
          </p>
        </header>

        {/* ==================================================
            URUNLER
            ================================================== */}
        {market.products.length === 0 ? (
          <div className="mt-12">
            <p className="text-sm" style={{ color: "var(--c-muted)" }}>
              {t.collection.noProductsInCategory}
            </p>
            <Link href={backHref} className="c-btn c-btn--ghost mt-6">
              <span aria-hidden="true" className="dir-arrow">←</span>
              {t.collection.backToPage(market.page.name)}
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:mt-10 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {market.products.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isAuthenticated={Boolean(session)}
              />
            ))}
          </div>
        )}

        {/* ==================================================
            SAYFALAMA
            ================================================== */}
        {market.pageCount > 1 && (
          <nav
            className="mt-12 flex items-center justify-between gap-4"
            aria-label={t.common.pagination}
          >
            {market.pageNumber > 1 ? (
              <Link
                href={href(market.pageNumber - 1)}
                className="c-btn c-btn--ghost"
              >
                <span aria-hidden="true" className="dir-arrow">←</span>
                {t.common.previous}
              </Link>
            ) : (
              <span />
            )}

            <span className="text-xs" style={{ color: "var(--c-muted)" }}>
              {market.pageNumber} / {market.pageCount}
            </span>

            {market.pageNumber < market.pageCount ? (
              <Link
                href={href(market.pageNumber + 1)}
                className="c-btn c-btn--ghost"
              >
                {t.common.next}
                <span aria-hidden="true" className="dir-arrow">→</span>
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
      </main>

      <CollectionFooter brandName={market.page.name} tagline={null} />
    </div>
  );
}
