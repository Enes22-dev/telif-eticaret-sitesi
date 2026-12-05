import type { Metadata } from "next";
import { localizedSeo, SITE_URL } from "@/lib/seo";
import { localizedPath } from "@/i18n/config";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n, getLocale } from "@/i18n/server";
import {
  getProductDetail,
  getSimilarProducts,
  getSession,
  getCartItemCount,
} from "@telif-eticaret/core";
import { getProductInteractionState } from "@/app/[lang]/hesabim/actions";
import { CollectionHeader } from "@/components/collection/collection-header";
import { CollectionFooter } from "@/components/collection/collection-footer";
import { ProductCard } from "@/components/collection/product-card";
import { ProductGallery } from "@/components/product/product-gallery";
import { ProductPurchase } from "@/components/product/product-purchase";

export const revalidate = 300;

// ============================================================
//  URUN DETAY SAYFASI
//
//  Bes koleksiyon icin TEK SABLON. Tema, urunun bagli
//  oldugu koleksiyondan gelir — TELIF_ETICARET urunu koyu yeşille,
//  demo-klasik urunu krem zeminle acilir.
// ============================================================

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductDetail(slug, await getLocale());
  const seo = await localizedSeo(`/urun/${slug}`);

  if (!product) {
    return { title: (await getI18n()).t.product.notFound, robots: { index: false, follow: false } };
  }

  return {
    title: product.metaTitle ?? product.name,
    description: product.metaDescription ?? product.shortDesc ?? undefined,
    alternates: seo.alternates,
    openGraph: {
      type: "website",
      siteName: "(Telif)-ETicaret-Sitesi",
      url: seo.url,
      locale: seo.ogLocale,
      alternateLocale: seo.ogAlternateLocale,
      title: product.name,
      description: product.shortDesc ?? undefined,
      images: product.images[0] ? [product.images[0].url] : undefined,
    },
  };
}

export default async function UrunPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const { locale, t, href } = await getI18n();

  const product = await getProductDetail(slug, locale);
  if (!product) notFound();

  const session = await getSession();

  const [cartCount, interaction, related] = await Promise.all([
    session ? getCartItemCount(session.user.id) : Promise.resolve(0),
    getProductInteractionState(product.id),
    getSimilarProducts(
      product.id,
      product.collection?.slug ?? null,
      // Slug DEGIL id: ayni slug birden fazla sayfada olabilir.
      product.category.id,
      5,
      locale,
    ),
  ]);

  // Yapilandirilmis veri (schema.org Product) — arama
  // sonucunda fiyat/stok gosterimi icin. Metin panelden
  // geldigi icin "<" kacislanir (script icine HTML sizmasin).
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.metaDescription ?? product.shortDesc ?? undefined,
    image: product.images.map((i) => i.url),
    sku: product.slug,
    inLanguage: locale,
    ...(product.brand ? { brand: { "@type": "Brand", name: product.brand.name } } : {}),
    category: product.category.name,
    offers: {
      "@type": "Offer",
      url: SITE_URL + localizedPath(`/urun/${product.slug}`, locale),
      price: product.basePrice,
      priceCurrency: "TRY",
      availability: product.availability.purchasable
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  const theme = product.collection?.theme ?? "theme-telif-eticaret";
  const brandName = product.collection?.name ?? "TELIF_ETICARET";
  const collectionSlug = product.collection?.slug ?? "telif-eticaret";

  return (
    <div className={`theme ${theme}`}>
      <CollectionHeader
        brandName={brandName}
        slug={collectionSlug}
        isAuthenticated={Boolean(session)}
        cartCount={cartCount}
      />

      <main className="mx-auto max-w-350 px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
          }}
        />

        {/* ==================================================
            IZ SURME
            ================================================== */}
        <nav
          className="flex flex-wrap items-center gap-2 text-xs"
          style={{ color: "var(--c-muted)" }}
          aria-label={t.common.breadcrumb}
        >
          <Link
            href={href(`/koleksiyon/${collectionSlug}`)}
            className="no-underline"
            style={{ color: "var(--c-muted)" }}
          >
            {brandName}
          </Link>
          <span aria-hidden="true">·</span>

          {/*
            Ortadaki halka URUNUN KENDI KATEGORISI.

            Musteri buraya "Kategorilerimiz → Şişeler → ürün"
            yolundan geldi; geri donerken de ayni yere donmeli.
            Genel "Ürünler" listesine atmak, ozenle sectigi
            kategoriden onu koparirdi (dokuman 19).

            Kategoriye sayfa atanmamissa (gecis donemi) adres
            uretilemez; o durumda genel listeye duseriz.
          */}
          {product.category.pageSlug ? (
            <Link
              href={href(`/koleksiyon/${product.category.pageSlug}/${product.category.slug}`)}
              className="no-underline"
              style={{ color: "var(--c-muted)" }}
            >
              {product.category.name}
            </Link>
          ) : (
            <Link
              href={href(`/koleksiyon/${collectionSlug}/urunler`)}
              className="no-underline"
              style={{ color: "var(--c-muted)" }}
            >
              {t.collection.products}
            </Link>
          )}

          <span aria-hidden="true">·</span>
          <span style={{ color: "var(--c-ink)" }}>{product.name}</span>
        </nav>

        {/* ==================================================
            GORSELLER + SATIN ALMA
            ================================================== */}
        <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-14">
          <ProductGallery images={product.images} productName={product.name} />

          <div className="flex flex-col gap-6">
            <div>
              {product.brand && (
                <p
                  className="c-footer__title"
                  style={{ color: "var(--c-gold)" }}
                >
                  {product.brand.name}
                </p>
              )}

              <h1
                className="font-display mt-2"
                style={{
                  fontSize: "clamp(1.625rem, 3.4vw, 2.5rem)",
                  fontWeight: 400,
                  letterSpacing: "0.02em",
                  lineHeight: 1.15,
                  color: "var(--c-ink)",
                }}
              >
                {product.name}
              </h1>

              {product.shortDesc && (
                <p
                  className="mt-3 text-sm leading-relaxed sm:text-base"
                  style={{ color: "var(--c-muted)" }}
                >
                  {product.shortDesc}
                </p>
              )}
            </div>

            <div
              className="h-px w-full"
              style={{ background: "var(--c-line)" }}
              aria-hidden="true"
            />

            <ProductPurchase
              product={product}
              isAuthenticated={Boolean(session)}
              isFavorite={interaction.isFavorite}
              hasStockAlert={interaction.hasStockAlert}
            />
          </div>
        </div>

        {/* ==================================================
            DETAYLI ACIKLAMA
            ================================================== */}
        {product.description && (
          <section className="mt-16 sm:mt-20" aria-labelledby="aciklama">
            <h2 id="aciklama" className="c-section-title">
              {t.product.description}
            </h2>
            <div className="c-flourish" aria-hidden="true" />

            {/*
              Aciklama DUZ METIN olarak basiliyor.
              dangerouslySetInnerHTML KULLANILMIYOR — yonetici
              panelinden gelen icerik HTML olarak islenirse
              depolanmis XSS kapisi acilir.
              whitespace-pre-line satir sonlarini korur.
              break-words: bosluksuz UZUN bir dizi (URL, bosluksuz
              yapistirilmis metin) olmadan satir sonuna gelmiyor,
              kutunun disina tasip sayfayi yatay olarak genisletiyordu
              — 50.000 karaktere cikan sinirla bu daha kolay tetiklendi.
            */}
            <p
              className="mt-6 max-w-184 whitespace-pre-line break-words text-sm leading-relaxed sm:text-base"
              style={{ color: "var(--c-muted)" }}
            >
              {product.description}
            </p>
          </section>
        )}

        {/* ==================================================
            BENZER URUNLER
            ================================================== */}
        {related.length > 0 && (
          <section className="mt-16 sm:mt-20" aria-labelledby="benzer">
            <h2 id="benzer" className="c-section-title">
              {t.product.similar}
            </h2>
            <div className="c-flourish" aria-hidden="true" />

            <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
              {related.map((item) => (
                <ProductCard
                  key={item.id}
                  product={item}
                  isAuthenticated={Boolean(session)}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      <CollectionFooter brandName={brandName} tagline={product.shortDesc} />
    </div>
  );
}
