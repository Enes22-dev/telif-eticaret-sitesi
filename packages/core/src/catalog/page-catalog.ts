import { prisma } from "@telif-eticaret/db";
import {
  toCollectionProduct,
  COLLECTION_PRODUCT_SELECT,
  type CollectionProduct,
} from "./collection";
import {
  DEFAULT_CORE_LOCALE,
  pickLocalized,
  pickLocalizedRequired,
  type CoreLocale,
} from "../i18n/localize";

// ============================================================
//  SAYFA → KATEGORI → URUN
//
//  Sistemin uc seviyesi:
//
//      SAYFA (TELIF_ETICARET / demo-sade / demo-klasik / demo-modern / ATOLYE)
//        └── KATEGORI (Nargile, Siseler, Luleler…)
//              └── URUN
//
//  EN ONEMLI KURAL — SAYFA IZOLASYONU
//
//  "TELIF_ETICARET / Nargile" ile "demo-sade / Nargile" AYNI KATEGORI
//  DEGILDIR. Yalnizca adlari aynidir; sistemde tamamen
//  bagimsizdirlar.
//
//  Bu yuzden urun filtrelemesi ASLA soyle yapilmaz:
//
//      where: { category: { slug: "nargile" } }        ← YANLIS
//
//  Boyle bir sorgu TELIF_ETICARET sayfasinda demo-sade urunlerini de
//  getirir. Dogrusu once kategoriyi SAYFA ICINDE cozmek,
//  sonra ID ile filtrelemektir:
//
//      collectionId + slug  →  categoryId  →  urunler   ← DOGRU
//
//  Kategori ID'si zaten tek bir sayfaya ait oldugu icin
//  ID ile filtrelemek izolasyonu kendiliginden saglar.
// ============================================================

export type PageCategory = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  /** Musteriye gorunur urun sayisi. 0 olan kategoriler listelenmez. */
  productCount: number;
};

export type CategoryMarket = {
  page: { id: string; slug: string; name: string; theme: string };
  category: {
    id: string;
    slug: string;
    name: string;
    description: string | null;
    imageUrl: string | null;
  };
  products: CollectionProduct[];
  total: number;
  pageNumber: number;
  pageCount: number;
};

const PAGE_SIZE = 24;
const MAX_PAGE = 100;

/** Koleksiyon slug'i → tema sinifi. collection.ts ile ayni harita. */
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

/**
 * Sayfayi slug'indan cozer.
 *
 * Kapali (isActive=false) veya arsivlenmis sayfa null doner:
 * karti gizlemek TEK BASINA koruma degildir, adresi elle
 * yazan da girememeli.
 */
async function resolvePage(pageSlug: string) {
  if (!pageSlug || pageSlug.length > 120) return null;

  return prisma.collection.findFirst({
    where: { slug: pageSlug, deletedAt: null, isActive: true },
    select: { id: true, slug: true, name: true },
  });
}

// ============================================================
//  SAYFANIN KATEGORILERI — "Kategorilerimiz" bolumu
// ============================================================

/**
 * Bir sayfaya bagli, MUSTERIYE GOSTERILECEK kategoriler.
 *
 * GORUNURLUGU TEK BIR ANAHTAR BELIRLER: isActive.
 *
 * Onceki hali urunu olmayan kategorileri de gizliyordu
 * ("bos karta tiklayip urun yok ekrani gormesin" diye).
 * Bu GORUNMEYEN ikinci bir kuraldi ve sonucu su oldu:
 * yonetici kategoriyi ekliyor, panelde "Yayında" goruyor,
 * sitede bulamiyor ve sebebini hicbir yerde okuyamiyordu.
 *
 * Bos kategori artik gorunur; kartinda "0 ürün" yazar ve
 * sayfasinda anlamli bir bos durum mesaji cikar. Gizlemek
 * isteyen yonetici Pasif'e alir — tek, gorunur, ongorulebilir.
 *
 * Sayfasi atanmamis (collectionId = null) kategoriler
 * hicbir sayfada gorunmez — bu kasitli: yeri belirsiz bir
 * kategoriyi rastgele bir markanin altinda gostermektense
 * hic gostermemek dogrudur. Yonetim panelinde "Sayfa
 * atanmamis" olarak isaretlenirler.
 */
export async function getPageCategories(
  pageSlug: string,
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): Promise<PageCategory[]> {
  const page = await resolvePage(pageSlug);
  if (!page) return [];

  const categories = await prisma.category.findMany({
    where: {
      collectionId: page.id,
      isActive: true,
      deletedAt: null,
    },
    select: {
      id: true,
      slug: true,
      name: true,
      nameEn: true,
      nameRu: true,
      nameAr: true,
      description: true,
      descriptionEn: true,
      descriptionRu: true,
      descriptionAr: true,
      imageUrl: true,
      _count: {
        select: {
          products: { where: { deletedAt: null, isActive: true } },
        },
      },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    take: 100,
  });

  return categories.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: pickLocalizedRequired(c, "name", locale),
    description: pickLocalized(c, "description", locale),
    imageUrl: c.imageUrl,
    productCount: c._count.products,
  }));
}

// ============================================================
//  KATEGORI MAGAZASI — /koleksiyon/<sayfa>/<kategori>
// ============================================================

/**
 * Bir sayfanin bir kategorisindeki urunler.
 *
 * Kategori SAYFA ICINDE cozulur: ayni slug baska sayfalarda
 * da bulunabilir, o yuzden (collectionId, slug) cifti
 * kullanilir. Sonrasindaki urun sorgusu yalnizca categoryId
 * ile filtreler — baska bir sayfanin urununun buraya
 * sizmasi mumkun degildir.
 *
 * Sayfa veya kategori bulunamazsa null doner; cagiran taraf
 * 404 gosterir.
 */
export async function getCategoryMarket(
  pageSlug: string,
  categorySlug: string,
  pageNumber = 1,
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): Promise<CategoryMarket | null> {
  const page = await resolvePage(pageSlug);
  if (!page) return null;

  if (!categorySlug || categorySlug.length > 120) return null;

  const category = await prisma.category.findFirst({
    where: {
      // Iki kosul BIRLIKTE: kategori hem bu slug'a sahip
      // olmali hem de BU SAYFAYA ait olmali.
      collectionId: page.id,
      slug: categorySlug,
      isActive: true,
      deletedAt: null,
    },
    select: {
      id: true,
      slug: true,
      name: true,
      nameEn: true,
      nameRu: true,
      nameAr: true,
      description: true,
      descriptionEn: true,
      descriptionRu: true,
      descriptionAr: true,
      imageUrl: true,
    },
  });

  if (!category) return null;

  const safePage = Math.min(Math.max(1, Math.floor(pageNumber)), MAX_PAGE);

  // Yalnizca categoryId. Kategori tek bir sayfaya ait oldugu
  // icin bu filtre sayfa izolasyonunu kendiliginden saglar.
  const where = {
    categoryId: category.id,
    deletedAt: null,
    isActive: true,
  } as const;

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: COLLECTION_PRODUCT_SELECT,
      // Yoneticinin panelden surukleyerek belirledigi sira
      // esas alinir; esitlikte en yeni urun once gelir.
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      skip: (safePage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    page: {
      id: page.id,
      slug: page.slug,
      name: page.name,
      theme: themeFor(page.slug),
    },
    category: {
      id: category.id,
      slug: category.slug,
      name: pickLocalizedRequired(category, "name", locale),
      description: pickLocalized(category, "description", locale),
      imageUrl: category.imageUrl,
    },
    products: products.map((p) => toCollectionProduct(p, locale)),
    total,
    pageNumber: safePage,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}

// ============================================================
//  ADRES URETIMI
//
//  Tek yerde tanimli: adres bicimi degisirse (ornegin
//  /telif-eticaret/siseler'e gecilirse) yalnizca burasi degisir.
//  Sablonlara elle yazilmis adresler boyle bir degisiklikte
//  sessizce kirilirdi.
// ============================================================

/**
 * Kategori slug'i olarak KULLANILAMAYACAK degerler.
 *
 * Adres yapisi:  /koleksiyon/<sayfa>/<kategori>
 *
 * Ayni seviyede sabit alt sayfalar da var (ornegin
 * /koleksiyon/telif-eticaret/urunler). Next.js sabit parcayi dinamik
 * parcadan ONCE eslestirir; "urunler" adli bir kategori
 * acilirsa adresi sonsuza kadar o sabit sayfa tarafindan
 * golgelenir ve kategori ASLA acilmaz.
 *
 * Bu yuzden slug yonetim panelinde bastan reddedilir.
 */
export const RESERVED_CATEGORY_SLUGS = ["urunler"] as const;

export function isReservedCategorySlug(slug: string): boolean {
  return (RESERVED_CATEGORY_SLUGS as readonly string[]).includes(slug);
}

/** locale "tr" (varsayilan) icin onek eklenmez — Turkce adresler degismez. */
export function pageHref(pageSlug: string, locale: CoreLocale = DEFAULT_CORE_LOCALE): string {
  const prefix = locale === "tr" ? "" : `/${locale}`;
  return `${prefix}/koleksiyon/${pageSlug}`;
}

export function categoryHref(
  pageSlug: string,
  categorySlug: string,
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): string {
  const prefix = locale === "tr" ? "" : `/${locale}`;
  return `${prefix}/koleksiyon/${pageSlug}/${categorySlug}`;
}
