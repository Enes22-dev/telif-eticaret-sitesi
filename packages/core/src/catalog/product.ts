import { prisma, Prisma } from "@telif-eticaret/db";
import { resolveAvailability, type AvailabilityView } from "./home";
import {
  toCollectionProduct,
  COLLECTION_PRODUCT_SELECT,
  type CollectionProduct,
} from "./collection";
import {
  AVAILABILITY_LABELS,
  DEFAULT_CORE_LOCALE,
  pickLocalized,
  pickLocalizedRequired,
  localizeVariantName,
  type CoreLocale,
} from "../i18n/localize";

// ============================================================
//  URUN DETAY VERISI
//
//  Tema, urunun bagli oldugu KOLEKSIYONDAN gelir. Boylece
//  TELIF_ETICARET urunu koyu yeşille, demo-klasik urunu krem zeminle
//  acilir — musteri hangi markadan alisveris yaptigini
//  sayfa degistirince unutmaz.
// ============================================================

export type ProductVariantView = {
  id: string;
  name: string;
  colorName: string | null;
  sizeName: string | null;
  price: string;
  /** Satin alinabilir mi? */
  available: boolean;
  /** "Stokta" · "Son 3 ürün" · "Tükendi" */
  stockLabel: string;
  /** Uyari tonunda gosterilsin mi? */
  isLow: boolean;
  /**
   * Sepete eklenebilecek EN FAZLA adet.
   *
   * Kesin stok sayisi DEGIL — 20 ile sinirli. Rakip
   * firmalarin satis hacmini takip etmesini zorlastirir.
   */
  maxQuantity: number;
};

export type ProductDetail = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  shortDesc: string | null;
  brand: { name: string; slug: string } | null;
  category: {
    id: string;
    name: string;
    slug: string;
    /**
     * Kategorinin bagli oldugu sayfanin slug'i.
     *
     * Kirinti izinde kategoriye baglanti verebilmek icin
     * gerekli: kategori adresi /koleksiyon/<sayfa>/<kategori>
     * bicimindedir ve sayfa parcasi olmadan uretilemez.
     * null ise kategoriye sayfa atanmamis demektir.
     */
    pageSlug: string | null;
  };
  basePrice: string;
  compareAtPrice: string | null;
  images: { id: string; url: string; altText: string | null }[];
  variants: ProductVariantView[];
  availability: AvailabilityView;
  /** Tema ve gezinme icin — urunun ilk yayindaki koleksiyonu. */
  collection: { slug: string; name: string; theme: string } | null;
  metaTitle: string | null;
  metaDescription: string | null;
};

/** Dusuk stok esigi — bu sayinin altinda uyari gosterilir. */
const LOW_STOCK_THRESHOLD = 3;

/** Tek siparişte alinabilecek ust sinir (MADDE 16.2). */
const MAX_QUANTITY = 20;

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
 * Varyantin stok durumunu metne cevirir.
 *
 * KESIN SAYI VERILMEZ. "Son 3 ürün" esigin altinda
 * aciliyet yaratir; ustunde yalnizca "Stokta" denir.
 */
function stockView(
  stock: number,
  purchasable: boolean,
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): { label: string; isLow: boolean; available: boolean } {
  const labels = AVAILABILITY_LABELS[locale];

  if (!purchasable || stock <= 0) {
    return { label: labels.outOfStock, isLow: true, available: false };
  }

  if (stock <= LOW_STOCK_THRESHOLD) {
    return { label: labels.lowStock(stock), isLow: true, available: true };
  }

  return { label: labels.inStock, isLow: false, available: true };
}

export async function getProductDetail(
  slug: string,
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): Promise<ProductDetail | null> {
  if (!slug || slug.length > 120) return null;

  const product = await prisma.product.findFirst({
    where: {
      slug,
      deletedAt: null,
      isActive: true,
      category: { deletedAt: null, isActive: true },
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
      shortDesc: true,
      shortDescEn: true,
      shortDescRu: true,
      shortDescAr: true,
      basePrice: true,
      compareAtPrice: true,
      availability: true,
      metaTitle: true,
      metaDescription: true,
      brand: { select: { name: true, slug: true } },
      category: {
        select: {
          id: true,
          name: true,
          nameEn: true,
          nameRu: true,
          nameAr: true,
          slug: true,
          // Kategorinin bagli oldugu SAYFA. Yeni sistemde
          // urunun hangi markaya ait oldugu buradan belli
          // olur; ProductCollection yalnizca ek/elle atama.
          collection: {
            select: { slug: true, name: true, isActive: true, deletedAt: true },
          },
        },
      },
      images: {
        select: { id: true, url: true, altText: true },
        orderBy: { sortOrder: "asc" },
      },
      variants: {
        where: { deletedAt: null, isActive: true },
        select: {
          id: true,
          name: true,
          nameEn: true,
          nameRu: true,
          nameAr: true,
          colorName: true,
          sizeName: true,
          price: true,
          stock: true,
          // sku BILINCLI OLARAK YOK — ic stok kodu,
          // musteriye faydasi olmadigi gibi envanter
          // yapisini ele verir.
        },
        orderBy: { createdAt: "asc" },
      },
      collections: {
        select: {
          collection: {
            select: { slug: true, name: true, isActive: true, deletedAt: true },
          },
        },
      },
    },
  });

  if (!product) return null;

  const hasStock = product.variants.some((v) => v.stock > 0);
  const availability = resolveAvailability(product.availability, hasStock, locale);

  /*
    URUNUN SAYFASI

    Oncelik KATEGORININ SAYFASINDA. Yeni sistemde urunun
    markasi kategorisinden turur:  Sayfa → Kategori → Urun

    Kategoriye henuz sayfa atanmamissa (gecis donemi) elle
    yapilmis koleksiyon atamasina duseriz. Ikisi de yoksa
    varsayilan tema kullanilir.
  */
  const categoryPage = product.category.collection;

  const activeCollection =
    categoryPage && categoryPage.isActive && categoryPage.deletedAt === null
      ? categoryPage
      : product.collections.find(
          (c) => c.collection.isActive && c.collection.deletedAt === null,
        )?.collection;

  return {
    id: product.id,
    slug: product.slug,
    name: pickLocalizedRequired(product, "name", locale),
    description: pickLocalized(product, "description", locale),
    shortDesc: pickLocalized(product, "shortDesc", locale),
    brand: product.brand,
    category: {
      id: product.category.id,
      name: pickLocalizedRequired(product.category, "name", locale),
      slug: product.category.slug,
      pageSlug:
        categoryPage && categoryPage.isActive && categoryPage.deletedAt === null
          ? categoryPage.slug
          : null,
    },
    basePrice: product.basePrice.toFixed(2),
    compareAtPrice: product.compareAtPrice?.toFixed(2) ?? null,
    // Alt metin panelde TURKCE girilir. Diger dillerde bos
    // birakilir; sayfa urunun cevrilmis adini kullanir.
    images:
      locale === "tr"
        ? product.images
        : product.images.map((img) => ({ ...img, altText: null })),
    variants: product.variants.map((v) => {
      const view = stockView(v.stock, availability.purchasable, locale);

      return {
        id: v.id,
        name: localizeVariantName(v, locale),
        colorName: v.colorName,
        sizeName: v.sizeName,
        price: v.price.toFixed(2),
        available: view.available,
        stockLabel: view.label,
        isLow: view.isLow,
        maxQuantity: Math.min(v.stock, MAX_QUANTITY),
      };
    }),
    availability,
    collection: activeCollection
      ? {
          slug: activeCollection.slug,
          name: activeCollection.name,
          theme: themeFor(activeCollection.slug),
        }
      : null,
    // SEO basligi/aciklamasi panelde yalnizca TURKCE var. Diger
    // dillerde Turkce meta gostermek yerine null donulur; sayfa
    // cevrilmis urun adi ve kisa aciklamaya duser.
    metaTitle: locale === "tr" ? product.metaTitle : null,
    metaDescription: locale === "tr" ? product.metaDescription : null,
  };
}

/**
 * Benzer urunler.
 *
 * Once AYNI SAYFADAN (koleksiyon), yetmezse ayni kategoriden.
 * Musteri demo-klasik sayfasindayken TELIF_ETICARET urunu onerilmesin.
 *
 * KATEGORI ID ILE, SLUG ILE DEGIL
 *
 * Onceki hali kategoriye slug uzerinden bakiyordu:
 *
 *     where: { category: { slug: categorySlug } }
 *
 * Kategori slug'i artik global benzersiz DEGIL — "nargile"
 * hem TELIF_ETICARET hem demo-sade altinda bulunabilir. Slug ile arama,
 * demo-sade urun sayfasinda TELIF_ETICARET urunlerini "benzer urun" diye
 * onerirdi. ID tek bir sayfaya ait oldugu icin bu sizinti
 * mumkun degil.
 *
 * NOT: catalog/queries.ts icinde de getRelatedProducts var.
 * Isim cakismasini onlemek icin bu fonksiyon farkli adlandirildi.
 */
export async function getSimilarProducts(
  productId: string,
  collectionSlug: string | null,
  categoryId: string,
  limit = 5,
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): Promise<CollectionProduct[]> {
  const take = Math.min(Math.max(1, limit), 12);

  const base: Prisma.ProductWhereInput = {
    deletedAt: null,
    isActive: true,
    id: { not: productId },
  };

  // Once ayni sayfadan.
  let products = collectionSlug
    ? await prisma.product.findMany({
        where: {
          ...base,
          collections: { some: { collection: { slug: collectionSlug } } },
        },
        // Ortak select ve donusum kullaniliyor: kart alanlari
        // (ornegin rozetler) tek yerde tanimli olsun. Ayri bir
        // kopya, yeni bir alan eklendiginde sessizce eksik kalirdi.
        select: COLLECTION_PRODUCT_SELECT,
        orderBy: { createdAt: "desc" },
        take,
      })
    : [];

  // Sayfada yeterli urun yoksa ayni kategoriden tamamla.
  if (products.length < take) {
    const extra = await prisma.product.findMany({
      where: {
        ...base,
        categoryId,
        id: { notIn: [productId, ...products.map((p) => p.id)] },
      },
      select: COLLECTION_PRODUCT_SELECT,
      orderBy: { createdAt: "desc" },
      take: take - products.length,
    });

    products = [...products, ...extra];
  }

  return products.map((p) => toCollectionProduct(p, locale));
}
