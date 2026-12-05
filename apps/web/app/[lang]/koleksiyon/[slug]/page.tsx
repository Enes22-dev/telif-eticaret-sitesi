import type { Metadata } from "next";
import { localizedSeo } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n, getLocale } from "@/i18n/server";
import {
  getCollectionPage,
  getPageCategories,
  getSession,
  getCartItemCount,
} from "@telif-eticaret/core";
import { CollectionHeader } from "@/components/collection/collection-header";
import {
  HeroCarousel,
  type HeroSlide,
} from "@/components/collection/hero-carousel";
import { ProductCard } from "@/components/collection/product-card";
import { CategoryCard } from "@/components/collection/category-card";
import { CollectionFooter } from "@/components/collection/collection-footer";

export const revalidate = 300;

// ============================================================
//  KOLEKSIYON ANA SAYFASI
//
//  Bes koleksiyon AYNI SABLONU kullanir. Fark yalnizca
//  paletten ve icerikten gelir.
//
//  Kapali koleksiyon 404 doner — karti gizlemek TEK BASINA
//  koruma degildir; adresi elle yazan da giremez.
// ============================================================

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const page = await getCollectionPage(slug, await getLocale());
  const seo = await localizedSeo(`/koleksiyon/${slug}`);

  if (!page) {
    return {
      title: (await getI18n()).t.collection.notFound,
      robots: { index: false, follow: false },
    };
  }

  return {
    title: page.name,
    description: page.description ?? undefined,
    alternates: seo.alternates,
    openGraph: {
      type: "website",
      siteName: "(Telif)-ETicaret-Sitesi",
      url: seo.url,
      locale: seo.ogLocale,
      alternateLocale: seo.ogAlternateLocale,
      title: page.name,
      description: page.description ?? undefined,
      images: page.heroImage ? [page.heroImage] : undefined,
    },
  };
}

export default async function KoleksiyonPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const { locale, t, href } = await getI18n();

  const page = await getCollectionPage(slug, locale);
  if (!page) notFound();

  // Oturum durumu arayuzu sekillendirir (MADDE 10).
  const session = await getSession();

  const [cartCount, categories] = await Promise.all([
    session ? getCartItemCount(session.user.id) : Promise.resolve(0),
    // Bu sayfaya bagli kategoriler. Baska sayfanin kategorisi
    // buraya ASLA karismaz: sorgu collectionId ile filtreler.
    getPageCategories(page.slug, locale),
  ]);

  const productsHref = href(`/koleksiyon/${page.slug}/urunler`);

  /*
    HERO SLAYTLARI

    YALNIZCA yonetici panelinden eklenen slaytlar (Collection
    Slide) kullanilir. Otomatik slayt uretimi YOK: slayt
    tanimlanmamis koleksiyonda hero alani hic gorunmez.

    URUNLERDEN de SLAYT URETILMEZ: hero bir tanitim alani,
    urun listesi degil. Ne gosterilecegine yonetici karar verir.
  */
  const slides: HeroSlide[] = page.slides.map((s) => ({
    title: s.title,
    tagline: s.tagline ?? undefined,
    description: s.description ?? undefined,
    image: s.imageUrl,
    ctaLabel: s.ctaLabel ?? undefined,
    ctaHref: s.ctaHref ?? undefined,
  }));

  return (
    <div className={`theme ${page.theme}`}>
      <CollectionHeader
        brandName={page.name}
        slug={page.slug}
        isAuthenticated={Boolean(session)}
        cartCount={cartCount}
      />

      <main className="mx-auto max-w-350 px-4 sm:px-6 lg:px-8">
        {/* ==================================================
            HERO — slayt yoksa hic gosterilmez
            ================================================== */}
        {slides.length > 0 && (
          <div className="pt-4 sm:pt-6">
            <HeroCarousel slides={slides} />
          </div>
        )}

        {/* ==================================================
            KATEGORILERIMIZ

            Sayfanin ana gezinme bolumu. Musteri once
            kategoriyi secer, sonra o kategorinin urunlerini
            gorur:  Sayfa → Kategori → Urun

            Kategoriler yonetim panelinden DINAMIK gelir.
            Koda gomulu liste YOK: panelden eklenen kategori
            burada kendiliginden belirir, silinen kaybolur.
            ================================================== */}
        <section className="mt-12 sm:mt-16" aria-labelledby="kategorilerimiz">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 id="kategorilerimiz" className="c-section-title">
                {t.collection.categories}
              </h2>
              <div className="c-flourish" aria-hidden="true" />
            </div>

            {page.totalProducts > 0 && (
              <Link
                href={productsHref}
                className="c-btn c-btn--ghost hidden shrink-0 sm:inline-flex"
              >
                {t.collection.allProducts}
                <span aria-hidden="true" className="dir-arrow">→</span>
              </Link>
            )}
          </div>

          {categories.length === 0 ? (
            <p className="mt-8 text-sm" style={{ color: "var(--c-muted)" }}>
              {t.collection.noCategories}
            </p>
          ) : (
            <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
              {categories.map((category) => (
                <CategoryCard
                  key={category.id}
                  pageSlug={page.slug}
                  category={category}
                />
              ))}
            </div>
          )}

          {/* Mobilde baslik satirinda yer kalmiyor;
              buton asagiya aliniyor. */}
          {page.totalProducts > 0 && (
            <div className="mt-7 sm:hidden">
              <Link href={productsHref} className="c-btn c-btn--ghost w-full">
                {t.collection.allProducts}
                <span aria-hidden="true" className="dir-arrow">→</span>
              </Link>
            </div>
          )}
        </section>

        {/* ==================================================
            ONE CIKAN URUNLER

            Kategorilerin ALTINDA kaldi: gezinme once gelir,
            vitrin sonra. Yonetici hicbir urunu one cikarmadiysa
            bolum hic gorunmez — bos bir baslik sayfayi
            yarim birakilmis gosterir.
            ================================================== */}
        {page.featured.length > 0 && (
          <section className="mt-12 sm:mt-16" aria-labelledby="one-cikan">
            <h2 id="one-cikan" className="c-section-title">
              {t.collection.featured}
            </h2>
            <div className="c-flourish" aria-hidden="true" />

            <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
              {page.featured.slice(0, 5).map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isAuthenticated={Boolean(session)}
                />
              ))}
            </div>
          </section>
        )}
      </main>

      <CollectionFooter brandName={page.name} tagline={page.description} />
    </div>
  );
}