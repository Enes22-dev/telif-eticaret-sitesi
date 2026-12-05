import { prisma, Prisma } from "@telif-eticaret/db";
import {
  productListSchema,
  PRODUCT_PAGE_SIZE,
  type ProductListInput,
} from "../validation/catalog";

// ============================================================
//  MUSTERI TARAFI KATALOG SORGULARI
//
//  Bunlar server action DEGIL, dogrudan cagrilan okuma
//  fonksiyonlaridir. Sunucu bileseninden cagrilirlar.
//
//  ORTAK KURAL: Bu dosyadaki hicbir sorgu arsivlenmis veya
//  pasif kaydi dondurmez. Yonetici tarafi ayri fonksiyonlar
//  kullanir (apps/admin/.../actions.ts).
// ============================================================

/**
 * Musteriye gorunur urun kosulu.
 *
 * Tek bir yerde tanimli olmasi onemli: yeni bir sorgu
 * eklendiginde bu kosulu unutmak, arsivlenmis urunlerin
 * satista gorunmesine yol acar.
 */
const VISIBLE_PRODUCT = {
  deletedAt: null,
  isActive: true,
  category: { deletedAt: null, isActive: true },
} as const;

/** Musteriye gonderilen urun alanlari — MADDE 25. */
const PRODUCT_CARD_SELECT = {
  id: true,
  slug: true,
  name: true,
  shortDesc: true,
  basePrice: true,
  compareAtPrice: true,
  isFeatured: true,
  brand: { select: { name: true, slug: true } },
  category: { select: { name: true, slug: true } },
  images: {
    select: { url: true, altText: true },
    orderBy: { sortOrder: "asc" as const },
    take: 1,
  },
  variants: {
    where: { deletedAt: null, isActive: true },
    select: { id: true, stock: true, price: true },
  },
} satisfies Prisma.ProductSelect;

type ProductCard = {
  id: string;
  slug: string;
  name: string;
  shortDesc: string | null;
  price: string;
  compareAtPrice: string | null;
  isFeatured: boolean;
  brand: { name: string; slug: string } | null;
  category: { name: string; slug: string };
  image: { url: string; altText: string | null } | null;
  inStock: boolean;
};

/**
 * Ham Prisma sonucunu arayuze uygun bicime cevirir.
 *
 * Decimal string'e cevrilir: JSON serilestirmesinde
 * hassasiyet kaybi olmasin.
 *
 * Stok MIKTARI disari verilmez — yalnizca "var/yok".
 * Rakip firmalarin satis hacmini takip etmesini
 * zorlastirir ve zaten musteriye gerekli degildir.
 */
function toCard(p: Prisma.ProductGetPayload<{
  select: typeof PRODUCT_CARD_SELECT;
}>): ProductCard {
  const cheapest = p.variants.reduce<Prisma.Decimal | null>(
    (min, v) => (min === null || v.price.lessThan(min) ? v.price : min),
    null,
  );

  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    shortDesc: p.shortDesc,
    // Varyantli urunlerde "en dusuk varyant fiyati" gosterilir.
    price: (cheapest ?? p.basePrice).toString(),
    compareAtPrice: p.compareAtPrice?.toString() ?? null,
    isFeatured: p.isFeatured,
    brand: p.brand,
    category: p.category,
    image: p.images[0] ?? null,
    inStock: p.variants.some((v) => v.stock > 0),
  };
}

// ============================================================
//  LISTELEME
// ============================================================

export async function listPublicProducts(input: ProductListInput = {}) {
  // Gecersiz girdide varsayilana duseriz; hata firlatmiyoruz.
  // URL'den gelen bozuk bir parametre sayfayi kirmamali.
  const parsed = productListSchema.safeParse(input);
  const f = parsed.success
    ? parsed.data
    : productListSchema.parse({});

  const where: Prisma.ProductWhereInput = {
    ...VISIBLE_PRODUCT,

    ...(f.categorySlug ? { category: { slug: f.categorySlug } } : {}),
    ...(f.brandSlug ? { brand: { slug: f.brandSlug, deletedAt: null } } : {}),
    ...(f.collectionSlug
      ? {
          collections: {
            some: {
              collection: { slug: f.collectionSlug, deletedAt: null },
            },
          },
        }
      : {}),

    // Arama: Prisma parametreli sorgu uretir, string
    // birlestirme YOK (MADDE 1.6).
    ...(f.q
      ? {
          OR: [
            { name: { contains: f.q, mode: "insensitive" } },
            { shortDesc: { contains: f.q, mode: "insensitive" } },
            { brand: { name: { contains: f.q, mode: "insensitive" } } },
          ],
        }
      : {}),

    ...(f.minPrice !== undefined || f.maxPrice !== undefined
      ? {
          basePrice: {
            ...(f.minPrice !== undefined ? { gte: f.minPrice } : {}),
            ...(f.maxPrice !== undefined ? { lte: f.maxPrice } : {}),
          },
        }
      : {}),

    ...(f.inStockOnly
      ? { variants: { some: { stock: { gt: 0 }, deletedAt: null } } }
      : {}),
  };

  // Siralama enum'a kisitli — client kendi orderBy
  // ifadesini gonderemez.
  const orderBy: Prisma.ProductOrderByWithRelationInput =
    f.sort === "price-asc"
      ? { basePrice: "asc" }
      : f.sort === "price-desc"
        ? { basePrice: "desc" }
        : f.sort === "name-asc"
          ? { name: "asc" }
          : { createdAt: "desc" };

  const [products, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: PRODUCT_CARD_SELECT,
      orderBy,
      skip: (f.page - 1) * PRODUCT_PAGE_SIZE,
      take: PRODUCT_PAGE_SIZE,
    }),
    prisma.product.count({ where }),
  ]);

  return {
    products: products.map(toCard),
    total,
    page: f.page,
    pageCount: Math.ceil(total / PRODUCT_PAGE_SIZE),
  };
}

// ============================================================
//  URUN DETAYI
// ============================================================

export async function getPublicProduct(slug: string) {
  if (!slug || slug.length > 120) return null;

  const product = await prisma.product.findFirst({
    where: { slug, ...VISIBLE_PRODUCT },
    select: {
      id: true,
      slug: true,
      name: true,
      description: true,
      shortDesc: true,
      basePrice: true,
      compareAtPrice: true,
      metaTitle: true,
      metaDescription: true,
      brand: { select: { name: true, slug: true, logoUrl: true } },
      category: { select: { name: true, slug: true } },
      images: {
        select: { id: true, url: true, altText: true },
        orderBy: { sortOrder: "asc" },
      },
      variants: {
        where: { deletedAt: null, isActive: true },
        select: {
          id: true,
          name: true,
          colorName: true,
          sizeName: true,
          price: true,
          stock: true,
          // sku BILINCLI OLARAK verilmiyor: ic stok kodudur,
          // musteriye bir faydasi yok.
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!product) return null;

  return {
    ...product,
    basePrice: product.basePrice.toString(),
    compareAtPrice: product.compareAtPrice?.toString() ?? null,
    variants: product.variants.map((v) => ({
      id: v.id,
      name: v.name,
      colorName: v.colorName,
      sizeName: v.sizeName,
      price: v.price.toString(),
      // Kesin stok sayisi yerine durum bilgisi.
      // "Son 3 urun" gibi bir uyari gerekiyorsa esik
      // burada belirlenir, ham sayi disari cikmaz.
      inStock: v.stock > 0,
      isLowStock: v.stock > 0 && v.stock <= 3,
    })),
  };
}

// ============================================================
//  TAKSONOMI — menu ve filtreler icin
// ============================================================

export async function getNavigationCategories() {
  const categories = await prisma.category.findMany({
    where: { deletedAt: null, isActive: true, parentId: null },
    select: {
      id: true,
      name: true,
      slug: true,
      imageUrl: true,
      children: {
        where: { deletedAt: null, isActive: true },
        select: { id: true, name: true, slug: true },
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    take: 50,
  });

  return categories;
}

export async function getPublicBrands() {
  return prisma.brand.findMany({
    where: { deletedAt: null, isActive: true },
    select: { id: true, name: true, slug: true, logoUrl: true },
    orderBy: { name: "asc" },
    take: 200,
  });
}

export async function getPublicCollections() {
  return prisma.collection.findMany({
    where: { deletedAt: null, isActive: true },
    select: { id: true, name: true, slug: true, description: true, imageUrl: true },
    orderBy: { name: "asc" },
    take: 50,
  });
}

// getCategoryBySlug KALDIRILDI.
//
// Kategori slug'i artik GLOBAL BENZERSIZ DEGIL: ayni slug
// birden fazla sayfada bulunabilir ("telif-eticaret/nargile" ve
// "demo-sade/nargile"). Yalnizca slug alan bir arama, hangi
// sayfanin kategorisini dondurecegini garanti edemez.
//
// Yerine: getCategoryMarket(pageSlug, categorySlug)
//         (packages/core/src/catalog/page-catalog.ts)


// ============================================================
//  VITRIN
// ============================================================

export async function getFeaturedProducts(limit = 8) {
  const products = await prisma.product.findMany({
    where: { ...VISIBLE_PRODUCT, isFeatured: true },
    select: PRODUCT_CARD_SELECT,
    orderBy: { createdAt: "desc" },
    take: Math.min(limit, 24),
  });

  return products.map(toCard);
}

export async function getRelatedProducts(
  productId: string,
  categoryId: string,
  limit = 4,
) {
  const products = await prisma.product.findMany({
    where: {
      ...VISIBLE_PRODUCT,
      categoryId,
      id: { not: productId },
    },
    select: PRODUCT_CARD_SELECT,
    orderBy: { createdAt: "desc" },
    take: Math.min(limit, 12),
  });

  return products.map(toCard);
}

/**
 * Sitemap icin urun ve kategori adresleri.
 *
 * take siniri onemli: katalog buyudugunde sitemap'in
 * tek istekte tum tabloyu cekmesi sunucuyu zorlar.
 * Sinir asilirsa sitemap bolunmelidir.
 */
export async function getSitemapEntries() {
  const [products, categories, collections] = await Promise.all([
    prisma.product.findMany({
      where: VISIBLE_PRODUCT,
      select: { slug: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 5000,
    }),
    // Kategori adresi SAYFAYA baglidir: /koleksiyon/<sayfa>/<kategori>.
    // Sayfasi olmayan (collection NULL) veya sayfasi kapali kategori
    // musteri tarafinda hicbir yerde gorunmez — sitemap'e de girmez.
    prisma.category.findMany({
      where: {
        deletedAt: null,
        isActive: true,
        collection: { is: { deletedAt: null, isActive: true } },
      },
      select: {
        slug: true,
        updatedAt: true,
        collection: { select: { slug: true } },
      },
      take: 500,
    }),
    prisma.collection.findMany({
      where: { deletedAt: null, isActive: true },
      select: { slug: true, updatedAt: true },
      take: 200,
    }),
  ]);

  return {
    products,
    categories: categories.map((c) => ({
      slug: c.slug,
      pageSlug: c.collection!.slug,
      updatedAt: c.updatedAt,
    })),
    collections,
  };
}