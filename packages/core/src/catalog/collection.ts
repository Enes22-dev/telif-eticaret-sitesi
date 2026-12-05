import { prisma, Prisma } from "@telif-eticaret/db";
import { resolveAvailability } from "./home";
import {
  DEFAULT_CORE_LOCALE,
  pickLocalized,
  pickLocalizedRequired,
  type CoreLocale,
} from "../i18n/localize";

// ============================================================
//  KOLEKSIYON SAYFASI VERISI
//
//  Her koleksiyonun kendi ana sayfasi var. Bu sorgu o sayfayi
//  tek seferde besler: koleksiyon bilgisi + hero slaytlari
//  + one cikan urunler.
//
//  KAPALI KOLEKSIYON null DONER. Yonetici panelden kapattiginda
//  musteri adresi elle yazsa bile sayfaya erisemez — kart
//  gizlemek tek basina koruma DEGILDIR.
// ============================================================

export type CollectionSlideData = {
  title: string;
  tagline: string | null;
  description: string | null;
  imageUrl: string;
  ctaLabel: string | null;
  ctaHref: string | null;
};

export type CollectionProduct = {
  id: string;
  slug: string;
  name: string;
  price: string;
  compareAtPrice: string | null;
  image: { url: string; altText: string | null } | null;
  availabilityLabel: string;
  purchasable: boolean;
  tone: "ok" | "warn" | "muted" | "special";
  defaultVariantId: string | null;

  /**
   * Yonetici tarafindan elle isaretlenen kart rozetleri.
   *
   * "Tukendi" BURADA DEGIL: o availability ve stoktan
   * hesaplanir (availabilityLabel / tone). Elle yonetilen
   * bir bayrak olsaydi, stok bitince isaretlemeyi unutan
   * biri yuzunden satilamayan urun satista gorunurdu.
   */
  badges: { discount: boolean; popular: boolean; isNew: boolean };
};

export type CollectionPage = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  heroImage: string | null;
  theme: string;
  slides: CollectionSlideData[];
  featured: CollectionProduct[];
  totalProducts: number;
};

const PRODUCT_SELECT = {
  id: true,
  slug: true,
  name: true,
  nameEn: true,
  nameRu: true,
  nameAr: true,
  basePrice: true,
  compareAtPrice: true,
  availability: true,
  isDiscount: true,
  isPopular: true,
  isNew: true,
  images: {
    select: { url: true, altText: true },
    orderBy: { sortOrder: "asc" as const },
    take: 1,
  },
  variants: {
    where: { deletedAt: null, isActive: true },
    select: { id: true, price: true, stock: true },
    orderBy: { createdAt: "asc" as const },
  },
} satisfies Prisma.ProductSelect;

function toProduct(
  p: Prisma.ProductGetPayload<{ select: typeof PRODUCT_SELECT }>,
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): CollectionProduct {
  const hasStock = p.variants.some((v) => v.stock > 0);
  const view = resolveAvailability(p.availability, hasStock, locale);

  const cheapest = p.variants.reduce<Prisma.Decimal | null>(
    (min, v) => (min === null || v.price.lessThan(min) ? v.price : min),
    null,
  );

  const buyable = p.variants.find((v) => v.stock > 0) ?? null;

  return {
    id: p.id,
    slug: p.slug,
    name: pickLocalizedRequired(p, "name", locale),
    price: (cheapest ?? p.basePrice).toFixed(2),
    compareAtPrice: p.compareAtPrice?.toFixed(2) ?? null,
    image: p.images[0] ?? null,
    availabilityLabel: view.label,
    purchasable: view.purchasable && buyable !== null,
    tone: view.tone,
    defaultVariantId: view.purchasable ? (buyable?.id ?? null) : null,
    badges: {
      discount: p.isDiscount,
      popular: p.isPopular,
      isNew: p.isNew,
    },
  };
}

/** Urun kartlarini uretirken disaridan da kullanilabilsin. */
export { toProduct as toCollectionProduct, PRODUCT_SELECT as COLLECTION_PRODUCT_SELECT };

function themeFor(slug: string): string {
  const map: Record<string, string> = {
    "telif-eticaret": "theme-telif-eticaret",
    "demo-klasik": "theme-demo-klasik",
    "demo-sade": "theme-demo-sade",
    shishastar: "theme-demo-modern",
    atolye: "theme-atolye",
  };
  return map[slug] ?? "theme-telif-eticaret";
}

export async function getCollectionPage(
  slug: string,
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): Promise<CollectionPage | null> {
  if (!slug || slug.length > 120) return null;

  const collection = await prisma.collection.findFirst({
    where: { slug, deletedAt: null, isActive: true },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      descriptionEn: true,
      descriptionRu: true,
      descriptionAr: true,
      imageUrl: true,
      cardImageUrl: true,
      slides: {
        where: { isActive: true },
        select: {
          title: true,
          titleEn: true,
          titleRu: true,
          titleAr: true,
          tagline: true,
          taglineEn: true,
          taglineRu: true,
          taglineAr: true,
          description: true,
          descriptionEn: true,
          descriptionRu: true,
          descriptionAr: true,
          imageUrl: true,
          ctaLabel: true,
          ctaLabelEn: true,
          ctaLabelRu: true,
          ctaLabelAr: true,
          ctaHref: true,
        },
        orderBy: { sortOrder: "asc" },
        take: 8,
      },
    },
  });

  if (!collection) return null;

  const where: Prisma.ProductWhereInput = {
    deletedAt: null,
    isActive: true,
    collections: { some: { collectionId: collection.id } },
  };

  const [featured, totalProducts] = await Promise.all([
    prisma.product.findMany({
      where,
      select: PRODUCT_SELECT,
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      take: 10,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    id: collection.id,
    slug: collection.slug,
    name: collection.name,
    description: pickLocalized(collection, "description", locale),
    heroImage: collection.imageUrl ?? collection.cardImageUrl,
    theme: themeFor(collection.slug),
    // Slayt metinleri panelden dile gore girilir; bos ceviri Turkceye duser.
    slides: collection.slides.map((s) => ({
      title: pickLocalizedRequired(s, "title", locale),
      tagline: pickLocalized(s, "tagline", locale),
      description: pickLocalized(s, "description", locale),
      imageUrl: s.imageUrl,
      ctaLabel: pickLocalized(s, "ctaLabel", locale),
      ctaHref: s.ctaHref,
    })),
    featured: featured.map((p) => toProduct(p, locale)),
    totalProducts,
  };
}

/**
 * Koleksiyondaki tum urunler — "Tumunu gor" sayfasi icin.
 *
 * categorySlug ve query parametreleri demo-sade gibi genis
 * urun yelpazesi olan koleksiyonlar icin filtreleme saglar.
 * Diger koleksiyonlarda bu parametreler kullanilmayabilir,
 * ama sorgu hepsinde ayni sekilde calisir.
 */
export async function listCollectionProducts(
  slug: string,
  page = 1,
  options: { categorySlug?: string; query?: string } = {},
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): Promise<{
  products: CollectionProduct[];
  total: number;
  page: number;
  pageCount: number;
} | null> {
  const PAGE_SIZE = 24;
  const safePage = Math.min(Math.max(1, Math.floor(page)), 100);

  const collection = await prisma.collection.findFirst({
    where: { slug, deletedAt: null, isActive: true },
    select: { id: true },
  });

  if (!collection) return null;

  // MADDE 16.2 — Arama sorgusu uzunlugu sinirlanir.
  // Kontrolsuz uzunlukta bir LIKE sorgusu veritabanini
  // gereksiz yere yorar.
  const safeQuery = options.query?.trim().slice(0, 100);

  const where: Prisma.ProductWhereInput = {
    deletedAt: null,
    isActive: true,

    /*
      SAYFA AIDIYETI — iki kaynak.

      1. Urunun KATEGORISI bu sayfaya bagliysa (yeni sistem;
         asil kaynak). Kategori zaten bir sayfaya ait oldugu
         icin urunun sayfasi buradan turuyor.

      2. Urun DOGRUDAN bu koleksiyona atanmissa (mevcut
         ProductCollection kaydi). Bu, bir urunu ikinci bir
         sayfada da gostermek icin elle yapilan atama.

      Ikisinin birlesimini aliyoruz: aksi halde kategorileri
      henuz sayfalara atanmamis magazalarda "Tumunu gor"
      sayfasi bir anda BOS gorunurdu.

      Kategori sayfasinda (getCategoryMarket) boyle bir
      birlesim YOKTUR: orada izolasyon katidir, yalnizca
      categoryId ile filtrelenir.
    */
    OR: [
      { category: { collectionId: collection.id } },
      { collections: { some: { collectionId: collection.id } } },
    ],

    /*
      Kategori filtresi SAYFA ICINDE cozulur.

      Yalnizca slug'a bakmak yetmez: ayni slug baska bir
      sayfada da bulunabilir ve o kategorinin bir urunu
      elle bu koleksiyona atanmis olabilirdi. O durumda
      filtre yabanci bir kategorinin urununu gosterirdi.
    */
    ...(options.categorySlug
      ? {
          category: {
            slug: options.categorySlug,
            collectionId: collection.id,
          },
        }
      : {}),
    ...(safeQuery
      ? {
          name: {
            contains: safeQuery,
            mode: "insensitive" as const,
          },
        }
      : {}),
  };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: PRODUCT_SELECT,
      orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
      skip: (safePage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    products: products.map((p) => toProduct(p, locale)),
    total,
    page: safePage,
    pageCount: Math.ceil(total / PAGE_SIZE),
  };
}

/**
 * Bir sayfanin filtre panelinde gosterilecek kategoriler.
 *
 * KATEGORI SAYFAYA BAGLIDIR. Onceki hali "urunlerinden biri
 * bu koleksiyonda olan kategoriler" diyordu; bu, ayni adli
 * baska sayfa kategorilerini de listeye sokabiliyordu.
 * Artik dogrudan collectionId ile filtreleniyor.
 *
 * Urunu olmayan kategori listelenmez: bos bir filtreye
 * tiklayip "urun yok" ekrani gormek kullaniciyi yaniltir.
 */
export async function getCollectionCategories(
  slug: string,
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): Promise<{ slug: string; name: string; count: number }[]> {
  const collection = await prisma.collection.findFirst({
    where: { slug, deletedAt: null, isActive: true },
    select: { id: true },
  });

  if (!collection) return [];

  const categories = await prisma.category.findMany({
    where: {
      collectionId: collection.id,
      isActive: true,
      deletedAt: null,
    },
    select: {
      slug: true,
      name: true,
      nameEn: true,
      nameRu: true,
      nameAr: true,
      _count: {
        select: {
          products: { where: { deletedAt: null, isActive: true } },
        },
      },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    take: 100,
  });

  // Filtre panelinde bos kategori GOSTERILMEZ: burada amac
  // mevcut urunleri daraltmak, sonucu sifira dusurmek degil.
  // Kategori kartlari (getPageCategories) bundan farkli —
  // orada yoneticinin kurdugu yapinin tamami gorunur.
  return categories
    .filter((c) => c._count.products > 0)
    .map((c) => ({
      slug: c.slug,
      name: pickLocalizedRequired(c, "name", locale),
      count: c._count.products,
    }));
}
