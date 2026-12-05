import type { Metadata } from "next";
import { localizedSeo } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getI18n } from "@/i18n/server";
import {
  getCollectionPage,
  listCollectionProducts,
  getCollectionCategories,
  getSession,
  getCartItemCount,
} from "@telif-eticaret/core";
import { CollectionHeader } from "@/components/collection/collection-header";
import { ProductCard } from "@/components/collection/product-card";
import { CollectionFooter } from "@/components/collection/collection-footer";

export const revalidate = 300;

// ============================================================
//  KOLEKSIYON URUN LISTESI
//
//  MADDE: Genel bir "tum urunler" sayfasi YOK — her koleksiyon
//  kendi urunlerini gosterir.
//
//  KATEGORI FILTRESI VE ARAMA yalnizca demo-sade icin gosterilir.
//  demo-sade restoran sarf malzemesi satiyor: pecete, kurdan,
//  seker gibi COK SAYIDA farkli urun turu var, tek listede
//  gezinmek zor. Diger koleksiyonlarda ((Telif)-ETicaret-Sitesi, demo-klasik, demo-modern)
//  urun sayisi az oldugu icin filtreye gerek yok — gereksiz
//  bir arayuz elemani sadece dikkat dagitir.
// ============================================================

const FILTERABLE_COLLECTIONS = new Set(["demo-sade"]);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { locale, t } = await getI18n();
  const seo = await localizedSeo(`/koleksiyon/${slug}/urunler`);
  const page = await getCollectionPage(slug, locale);

  if (!page) {
    return {
      title: t.collection.notFound,
      robots: { index: false, follow: false },
    };
  }

  return {
    title: t.collection.productsOf(page.name),
    description: page.description ?? undefined,
    alternates: seo.alternates,
  };
}

export default async function KoleksiyonUrunlerPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ sayfa?: string; kategori?: string; q?: string }>;
}) {
  const { slug } = await params;
  const { sayfa, kategori, q } = await searchParams;

  const parsed = Number.parseInt(sayfa ?? "1", 10);
  const currentPage = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;

  const { locale, t, href } = await getI18n();

  const collection = await getCollectionPage(slug, locale);
  if (!collection) notFound();

  const showFilters = FILTERABLE_COLLECTIONS.has(slug);

  const [result, categories] = await Promise.all([
    listCollectionProducts(
      slug,
      currentPage,
      {
        categorySlug: showFilters ? kategori : undefined,
        query: showFilters ? q : undefined,
      },
      locale,
    ),
    showFilters ? getCollectionCategories(slug, locale) : Promise.resolve([]),
  ]);

  if (!result) notFound();

  const session = await getSession();
  const cartCount = session ? await getCartItemCount(session.user.id) : 0;

  return (
    <div className={`theme ${collection.theme}`}>
      <CollectionHeader
        brandName={collection.name}
        slug={collection.slug}
        isAuthenticated={Boolean(session)}
        cartCount={cartCount}
      />

      <main className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
        <Link
          href={href(`/koleksiyon/${collection.slug}`)}
          className="inline-flex items-center gap-2 text-sm no-underline"
          style={{ color: "var(--c-muted)" }}
        >
          <span aria-hidden="true" className="dir-arrow">←</span>
          {t.collection.homeOf(collection.name)}
        </Link>

        <div className="mt-6">
          <h1 className="c-section-title">{t.collection.allProductsTitle}</h1>
          <div className="c-flourish" aria-hidden="true" />

          <p className="mt-4 text-sm" style={{ color: "var(--c-muted)" }}>
            {t.common.productCount(result.total)}
          </p>
        </div>

        {/* ================================================
            ARAMA + KATEGORI FILTRESI — yalnizca demo-sade
            ================================================ */}
        {showFilters && (
          <div className="mt-6 flex flex-col gap-4">
            <SearchBox
              collectionSlug={slug}
              currentQuery={q ?? ""}
              currentCategory={kategori ?? ""}
            />

            {categories.length > 0 && (
              <CategoryFilter
                collectionSlug={slug}
                categories={categories}
                activeCategory={kategori ?? ""}
                currentQuery={q ?? ""}
              />
            )}
          </div>
        )}

        {result.products.length === 0 ? (
          <div className="mt-16 text-center">
            <p className="text-sm" style={{ color: "var(--c-muted)" }}>
              {kategori || q
                ? t.collection.noSearchResults
                : t.collection.noProducts}
            </p>
            <Link
              href={
                kategori || q
                  ? href(`/koleksiyon/${collection.slug}/urunler`)
                  : href(`/koleksiyon/${collection.slug}`)
              }
              className="c-btn c-btn--ghost mt-6"
            >
              {kategori || q ? t.collection.clearFilters : t.collection.backToHome}
            </Link>
          </div>
        ) : (
          <>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {result.products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isAuthenticated={Boolean(session)}
                />
              ))}
            </div>

            {result.pageCount > 1 && (
              <Pagination
                slug={collection.slug}
                page={result.page}
                pageCount={result.pageCount}
                kategori={kategori}
                q={q}
              />
            )}
          </>
        )}
      </main>

      <CollectionFooter
        brandName={collection.name}
        tagline={collection.description}
      />
    </div>
  );
}

// ============================================================
//  ARAMA KUTUSU
//
//  GET formu: JavaScript gerektirmez, geri tusu dogru
//  calisir, arama sonucu paylasilabilir bir baglanti olur.
// ============================================================

async function SearchBox({
  collectionSlug,
  currentQuery,
  currentCategory,
}: {
  collectionSlug: string;
  currentQuery: string;
  currentCategory: string;
}) {
  const { t, href } = await getI18n();
  return (
    <form
      action={href(`/koleksiyon/${collectionSlug}/urunler`)}
      method="get"
      className="flex gap-2"
    >
      {/* Kategori secili kalirsa aramada da korunur */}
      {currentCategory && (
        <input type="hidden" name="kategori" value={currentCategory} />
      )}

      <input
        type="search"
        name="q"
        defaultValue={currentQuery}
        placeholder={t.collection.searchPlaceholder}
        className="c-input flex-1"
        maxLength={100}
      />
      <button type="submit" className="c-btn c-btn--solid px-5!">
        {t.collection.search}
      </button>
    </form>
  );
}

// ============================================================
//  KATEGORI FILTRESI
//
//  Duz bir buton grubu — dropdown DEGIL. Musteri kac secenek
//  oldugunu ve hangisinin secili oldugunu tek bakista gorsun.
// ============================================================

async function CategoryFilter({
  collectionSlug,
  categories,
  activeCategory,
  currentQuery,
}: {
  collectionSlug: string;
  categories: { slug: string; name: string; count: number }[];
  activeCategory: string;
  currentQuery: string;
}) {
  const { t, href } = await getI18n();
  function hrefFor(categorySlug: string): string {
    const search = new URLSearchParams();
    if (currentQuery) search.set("q", currentQuery);
    if (categorySlug) search.set("kategori", categorySlug);
    const qs = search.toString();
    return href(`/koleksiyon/${collectionSlug}/urunler${qs ? `?${qs}` : ""}`);
  }

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label={t.collection.categoryFilter}>
      <Link
        href={hrefFor("")}
        className="c-btn px-4! py-2! text-[0.75rem]!"
        style={{
          background: !activeCategory ? "var(--c-accent)" : "transparent",
          color: !activeCategory ? "var(--c-bg)" : "var(--c-ink)",
          borderColor: !activeCategory ? "var(--c-accent)" : "var(--c-line)",
        }}
        aria-current={!activeCategory ? "true" : undefined}
      >
        {t.collection.all}
      </Link>

      {categories.map((cat) => {
        const active = cat.slug === activeCategory;
        return (
          <Link
            key={cat.slug}
            href={hrefFor(cat.slug)}
            className="c-btn px-4! py-2! text-[0.75rem]!"
            style={{
              background: active ? "var(--c-accent)" : "transparent",
              color: active ? "var(--c-bg)" : "var(--c-ink)",
              borderColor: active ? "var(--c-accent)" : "var(--c-line)",
            }}
            aria-current={active ? "true" : undefined}
          >
            {cat.name}
            <span
              className="ms-1.5 text-[0.6875rem]"
              style={{
                color: active
                  ? "color-mix(in srgb, var(--c-bg) 70%, transparent)"
                  : "var(--c-muted)",
              }}
            >
              {cat.count}
            </span>
          </Link>
        );
      })}
    </div>
  );
}

// ============================================================
//  SAYFALAMA — filtre parametreleri korunur
// ============================================================

async function Pagination({
  slug,
  page,
  pageCount,
  kategori,
  q,
}: {
  slug: string;
  page: number;
  pageCount: number;
  kategori?: string;
  q?: string;
}) {
  const { t, href } = await getI18n();
  const base = href(`/koleksiyon/${slug}/urunler`);

  function hrefFor(target: number): string {
    const search = new URLSearchParams();
    search.set("sayfa", String(target));
    if (kategori) search.set("kategori", kategori);
    if (q) search.set("q", q);
    return `${base}?${search.toString()}`;
  }

  const window = 2;
  const start = Math.max(1, page - window);
  const end = Math.min(pageCount, page + window);

  const pages: number[] = [];
  for (let i = start; i <= end; i++) pages.push(i);

  return (
    <nav
      className="mt-12 flex items-center justify-center gap-2"
      aria-label={t.common.pagination}
    >
      {page > 1 && (
        <Link
          href={hrefFor(page - 1)}
          className="c-btn c-btn--ghost px-4! py-2.5!"
          aria-label={t.common.previousPage}
        >
          <span aria-hidden="true" className="dir-arrow">←</span>
        </Link>
      )}

      {start > 1 && (
        <>
          <PageLink href={hrefFor(1)} n={1} current={page} />
          {start > 2 && (
            <span style={{ color: "var(--c-muted)" }} aria-hidden="true">
              …
            </span>
          )}
        </>
      )}

      {pages.map((n) => (
        <PageLink key={n} href={hrefFor(n)} n={n} current={page} />
      ))}

      {end < pageCount && (
        <>
          {end < pageCount - 1 && (
            <span style={{ color: "var(--c-muted)" }} aria-hidden="true">
              …
            </span>
          )}
          <PageLink href={hrefFor(pageCount)} n={pageCount} current={page} />
        </>
      )}

      {page < pageCount && (
        <Link
          href={hrefFor(page + 1)}
          className="c-btn c-btn--ghost px-4! py-2.5!"
          aria-label={t.common.nextPage}
        >
          <span aria-hidden="true" className="dir-arrow">→</span>
        </Link>
      )}
    </nav>
  );
}

function PageLink({
  href,
  n,
  current,
}: {
  href: string;
  n: number;
  current: number;
}) {
  const active = n === current;

  return (
    <Link
      href={href}
      className={`c-btn px-4! py-2.5! ${active ? "c-btn--solid" : "c-btn--ghost"}`}
      aria-current={active ? "page" : undefined}
    >
      {n}
    </Link>
  );
}