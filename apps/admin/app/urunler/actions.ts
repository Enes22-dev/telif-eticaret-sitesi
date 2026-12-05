"use server";

import { prisma, Prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  requireAdmin,
  variantSchema,
  stockSchema,
  imageUrlSchema,
  getClientIp,
  getUserAgent,
  logAuditEvent,
} from "@telif-eticaret/core";

// ============================================================
//  GELISMIS URUN ISLEMLERI — varyant, gorsel, koleksiyon
//
//  Gunluk isler (urun ekle/duzenle/sil/sirala/listele)
//  simple-actions.ts dosyasindadir. Bu dosya, urun duzenleme
//  ekranindaki KATLANMIS panellerden cagrilir: renk/beden
//  varyantlari, galeri gorselleri ve koleksiyon atamasi.
//
//  Ayirmanin sebebi: iki grup farkli siklikta ve farkli
//  kisiler tarafindan kullaniliyor. Tek dosyada durduklarinda
//  hangi action'in hangi ekrandan cagrildigi izlenemiyordu.
//
//  ARAYUZ SOZLESMESI
//
//  --- VARYANT ---
//  createVariantAction(_, fd)   name="productId" "sku" "name"
//                               "colorName" "sizeName" "price"
//                               "stock" "isActive"
//  updateVariantAction(_, fd)   yukaridakiler + name="id"
//  updateStockAction(_, fd)     name="id" "stock"
//  archiveVariantAction(_, fd)  name="id"
//
//  --- GORSEL ---
//  addProductImageAction(_, fd)     name="productId" "url" "altText"
//  removeProductImageAction(_, fd)  name="id"
//
//  --- KOLEKSIYON ---
//  assignCollectionAction(_, fd)    name="productId" "collectionId"
//  removeCollectionAction(_, fd)    name="productId" "collectionId"
//
//  --- OKUMA ---
//  getProductDetail(productId)
// ============================================================

export type ProductState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[]>;
    }
  | { status: "success"; message: string };

const GENERIC_ERROR = "Islem tamamlanamadi.";

const MAX_IMAGES_PER_PRODUCT = 12;
const MAX_VARIANTS_PER_PRODUCT = 50;

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

function fieldErrorsOf(error: { flatten: () => { fieldErrors: unknown } }) {
  return error.flatten().fieldErrors as Record<string, string[]>;
}

function orNull(v: string | undefined): string | null {
  return v && v.length > 0 ? v : null;
}

function toDecimal(v: string): Prisma.Decimal {
  return new Prisma.Decimal(v);
}

// ============================================================
//  VARYANT
// ============================================================

// ============================================================
//  NOT: Urun olusturma, guncelleme, silme, geri alma ve
//  listeleme action'lari simple-actions.ts dosyasina tasindi.
//
//  Bu dosyada YALNIZCA gelismis islemler kaldi: varyant,
//  gorsel ve koleksiyon atamasi. Ikisi ayni yerde durdugunda
//  hangi action'in hangi ekrandan cagrildigi izlenemiyordu.
// ============================================================
export async function createVariantAction(
  _prev: ProductState,
  formData: FormData,
): Promise<ProductState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const productId = String(formData.get("productId") ?? "");
  if (!productId || productId.length > 40) {
    return { status: "error", message: GENERIC_ERROR };
  }

  const parsed = variantSchema.safeParse({
    sku: formData.get("sku"),
    name: formData.get("name"),
    nameEn: formData.get("nameEn") ?? "",
    nameRu: formData.get("nameRu") ?? "",
    nameAr: formData.get("nameAr") ?? "",
    colorName: formData.get("colorName") ?? "",
    sizeName: formData.get("sizeName") ?? "",
    price: formData.get("price"),
    stock: formData.get("stock"),
    isActive: formData.get("isActive") !== "off",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lutfen formu kontrol edin.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const d = parsed.data;

  try {
    const product = await prisma.product.findFirst({
      where: { id: productId, deletedAt: null },
      select: { id: true },
    });
    if (!product) return { status: "error", message: "Urun bulunamadi." };

    const count = await prisma.productVariant.count({
      where: { productId, deletedAt: null },
    });
    if (count >= MAX_VARIANTS_PER_PRODUCT) {
      return {
        status: "error",
        message: `Bir urunde en fazla ${MAX_VARIANTS_PER_PRODUCT} varyant olabilir.`,
      };
    }

    const created = await prisma.productVariant.create({
      data: {
        productId,
        sku: d.sku,
        name: d.name,
        nameEn: orNull(d.nameEn),
        nameRu: orNull(d.nameRu),
        nameAr: orNull(d.nameAr),
        colorName: orNull(d.colorName),
        sizeName: orNull(d.sizeName),
        price: toDecimal(d.price),
        stock: d.stock,
        isActive: d.isActive,
      },
      select: { id: true, sku: true, name: true, price: true, stock: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "VARIANT_CREATED",
      entityType: "ProductVariant",
      entityId: created.id,
      newValue: {
        productId,
        sku: created.sku,
        name: created.name,
        price: created.price.toFixed(2),
        stock: created.stock,
      },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath(`/urunler/${productId}`);
    return { status: "success", message: "Varyant eklendi." };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { status: "error", message: "Bu SKU zaten kullaniliyor." };
    }
    console.error("[create-variant] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function updateVariantAction(
  _prev: ProductState,
  formData: FormData,
): Promise<ProductState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  const current = await prisma.productVariant.findFirst({
    where: { id, deletedAt: null },
    select: {
      sku: true,
      name: true,
      nameEn: true,
      nameRu: true,
      nameAr: true,
      colorName: true,
      sizeName: true,
      price: true,
      stock: true,
      isActive: true,
    },
  });
  if (!current) return { status: "error", message: "Varyant bulunamadi." };

  /** Formda varsa form degeri, yoksa mevcut deger. */
  const field = (key: string, existing: string | null) =>
    formData.has(key) ? formData.get(key) : (existing ?? "");

  const parsed = variantSchema.safeParse({
    sku: field("sku", current.sku),
    name: field("name", current.name),
    nameEn: field("nameEn", current.nameEn),
    nameRu: field("nameRu", current.nameRu),
    nameAr: field("nameAr", current.nameAr),
    colorName: field("colorName", current.colorName),
    sizeName: field("sizeName", current.sizeName),
    price: field("price", current.price.toFixed(2)),
    stock: field("stock", String(current.stock)),
    isActive: formData.has("isActive")
      ? formData.get("isActive") !== "off"
      : current.isActive,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lutfen formu kontrol edin.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const d = parsed.data;

  try {
    const before = await prisma.productVariant.findUnique({
      where: { id },
      select: {
        productId: true,
        sku: true,
        name: true,
        price: true,
        stock: true,
        isActive: true,
      },
    });

    if (!before) return { status: "error", message: "Varyant bulunamadi." };

    const updated = await prisma.productVariant.update({
      where: { id },
      data: {
        sku: d.sku,
        name: d.name,
        nameEn: orNull(d.nameEn),
        nameRu: orNull(d.nameRu),
        nameAr: orNull(d.nameAr),
        colorName: orNull(d.colorName),
        sizeName: orNull(d.sizeName),
        price: toDecimal(d.price),
        stock: d.stock,
        isActive: d.isActive,
      },
      select: {
        sku: true,
        name: true,
        price: true,
        stock: true,
        isActive: true,
      },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "VARIANT_UPDATED",
      entityType: "ProductVariant",
      entityId: id,
      oldValue: { ...before, price: before.price.toFixed(2) },
      newValue: { ...updated, price: updated.price.toFixed(2) },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath(`/urunler/${before.productId}`);
    return { status: "success", message: "Varyant guncellendi." };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { status: "error", message: "Bu SKU zaten kullaniliyor." };
    }
    console.error("[update-variant] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function updateStockAction(
  _prev: ProductState,
  formData: FormData,
): Promise<ProductState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  const parsed = stockSchema.safeParse(formData.get("stock"));
  if (!parsed.success) {
    return { status: "error", message: "Gecerli bir stok degeri girin." };
  }

  try {
    const before = await prisma.productVariant.findUnique({
      where: { id },
      select: { productId: true, sku: true, stock: true },
    });

    if (!before) return { status: "error", message: "Varyant bulunamadi." };

    const reserved = await prisma.stockReservation.aggregate({
      where: {
        variantId: id,
        releasedAt: null,
        expiresAt: { gt: new Date() },
      },
      _sum: { quantity: true },
    });

    const reservedQty = reserved._sum.quantity ?? 0;

    if (parsed.data < reservedQty) {
      return {
        status: "error",
        message: `Su an ${reservedQty} adet odeme surecinde rezerve. Stok bunun altina dusurulemez.`,
      };
    }

    await prisma.productVariant.update({
      where: { id },
      data: { stock: parsed.data },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "STOCK_UPDATED",
      entityType: "ProductVariant",
      entityId: id,
      oldValue: { sku: before.sku, stock: before.stock },
      newValue: { sku: before.sku, stock: parsed.data },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath(`/urunler/${before.productId}`);
    return { status: "success", message: "Stok guncellendi." };
  } catch (error) {
    console.error("[update-stock] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function archiveVariantAction(
  _prev: ProductState,
  formData: FormData,
): Promise<ProductState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  try {
    const variant = await prisma.productVariant.findUnique({
      where: { id },
      select: { productId: true, sku: true },
    });

    if (!variant) return { status: "error", message: "Varyant bulunamadi." };

    const activeCount = await prisma.productVariant.count({
      where: { productId: variant.productId, deletedAt: null },
    });

    if (activeCount <= 1) {
      return {
        status: "error",
        message:
          "Bu urunun tek varyanti. Once yeni varyant ekleyin veya urunu arsivleyin.",
      };
    }

    await prisma.$transaction([
      prisma.productVariant.update({
        where: { id },
        data: { deletedAt: new Date(), isActive: false },
      }),
      prisma.cartItem.deleteMany({ where: { variantId: id } }),
    ]);

    await logAuditEvent({
      actorId: admin.user.id,
      action: "VARIANT_ARCHIVED",
      entityType: "ProductVariant",
      entityId: id,
      oldValue: { sku: variant.sku },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath(`/urunler/${variant.productId}`);
    return { status: "success", message: "Varyant arsivlendi." };
  } catch (error) {
    console.error("[archive-variant] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  GORSELLER
//
//  MADDE (Enes talebi): yalnizca .webp uzantisi kabul edilir.
//  Site genelinde WebP standardi benimsendi, buradan giren
//  bir gorsel bu standardi bozmasin diye sunucu tarafinda
//  da dogrulaniyor — istemci kontrolu tek basina yeterli
//  degil, tarayici araclariyla atlatilabilir.
// ============================================================

const imageSchema = z.object({
  productId: z.string().min(1).max(40),
  url: imageUrlSchema.refine(
    (v) => typeof v === "string" && v.toLowerCase().endsWith(".webp"),
    "Yalnızca .webp uzantılı görseller kabul edilir.",
  ),
  altText: z.string().trim().max(200).optional().or(z.literal("")),
});

export async function addProductImageAction(
  _prev: ProductState,
  formData: FormData,
): Promise<ProductState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = imageSchema.safeParse({
    productId: formData.get("productId"),
    url: formData.get("url") ?? "",
    altText: formData.get("altText") ?? "",
  });

  if (!parsed.success || !parsed.data.url) {
    const message =
      parsed.error?.issues[0]?.message ?? "Gecerli bir gorsel adresi girin.";
    return { status: "error", message };
  }

  const { productId, url, altText } = parsed.data;

  try {
    const count = await prisma.productImage.count({ where: { productId } });

    if (count >= MAX_IMAGES_PER_PRODUCT) {
      return {
        status: "error",
        message: `Bir urunde en fazla ${MAX_IMAGES_PER_PRODUCT} gorsel olabilir.`,
      };
    }

    const created = await prisma.productImage.create({
      data: {
        productId,
        url,
        altText: orNull(altText),
        sortOrder: count,
      },
      select: { id: true, url: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_IMAGE_ADDED",
      entityType: "Product",
      entityId: productId,
      newValue: { imageId: created.id, url: created.url },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath(`/urunler/${productId}`);
    revalidatePath("/atolye");
    return { status: "success", message: "Gorsel eklendi." };
  } catch (error) {
    console.error("[add-product-image] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function removeProductImageAction(
  _prev: ProductState,
  formData: FormData,
): Promise<ProductState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  try {
    const image = await prisma.productImage.findUnique({
      where: { id },
      select: { productId: true, url: true },
    });

    if (!image) return { status: "error", message: "Gorsel bulunamadi." };

    await prisma.productImage.delete({ where: { id } });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_IMAGE_REMOVED",
      entityType: "Product",
      entityId: image.productId,
      oldValue: { imageId: id, url: image.url },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath(`/urunler/${image.productId}`);
    revalidatePath("/atolye");
    return { status: "success", message: "Gorsel kaldirildi." };
  } catch (error) {
    console.error("[remove-product-image] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  OKUMA
// ============================================================

/**
 * Tek urunun tum detayini getirir — duzenleme sayfasi icin.
 *
 * NOT (tip guvenligi): Prisma'nin `select` ile daralttigi
 * payload tipi bazen TypeScript'in cikarim yapmasini
 * zorlastiriyor (ozellikle Decimal alanlar ic ice oldugunda).
 * Bu yuzden donen nesne ELLE yeniden insa ediliyor — her
 * alan acikca yaziliyor, boylece "possibly undefined" gibi
 * belirsiz tip hatalari olusmuyor ve okuyan kisi de tam
 * olarak neyin dondugunu goruyor.
 */
export async function getProductDetail(productId: string) {
  await requireAdmin();

  if (!productId || productId.length > 40) return null;

  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      shortDesc: true,
      basePrice: true,
      compareAtPrice: true,
      categoryId: true,
      brandId: true,
      isActive: true,
      isFeatured: true,
      metaTitle: true,
      metaDescription: true,
      deletedAt: true,
      createdAt: true,
      atelierPart: true,
      images: {
        select: { id: true, url: true, altText: true, sortOrder: true },
        orderBy: { sortOrder: "asc" },
      },
      variants: {
        where: { deletedAt: null },
        select: {
          id: true,
          sku: true,
          name: true,
          nameEn: true,
          nameRu: true,
          nameAr: true,
          colorName: true,
          sizeName: true,
          price: true,
          stock: true,
          isActive: true,
        },
        orderBy: { createdAt: "asc" },
      },
      collections: { select: { collectionId: true } },
    },
  });

  if (!product) return null;

  const variants = product.variants.map((variant) => ({
    id: variant.id,
    sku: variant.sku,
    name: variant.name,
    nameEn: variant.nameEn,
    nameRu: variant.nameRu,
    nameAr: variant.nameAr,
    colorName: variant.colorName,
    sizeName: variant.sizeName,
    price: variant.price.toFixed(2),
    stock: variant.stock,
    isActive: variant.isActive,
  }));

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    shortDesc: product.shortDesc,
    basePrice: product.basePrice.toFixed(2),
    compareAtPrice: product.compareAtPrice?.toFixed(2) ?? null,
    categoryId: product.categoryId,
    brandId: product.brandId,
    isActive: product.isActive,
    isFeatured: product.isFeatured,
    metaTitle: product.metaTitle,
    metaDescription: product.metaDescription,
    deletedAt: product.deletedAt,
    createdAt: product.createdAt,
    atelierPart: product.atelierPart,
    images: product.images,
    variants,
    collections: product.collections,
  };
}

// ============================================================
//  URUN — KOLEKSIYON ATAMA (Madde 32 — çoktan çok ilişki)
// ============================================================

export type CollectionAssignState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

export async function assignCollectionAction(
  _prev: CollectionAssignState,
  formData: FormData,
): Promise<CollectionAssignState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const productId = String(formData.get("productId") ?? "");
  if (!productId || productId.length > 40)
    return { status: "error", message: GENERIC_ERROR };

  const collectionId = String(formData.get("collectionId") ?? "");
  if (!collectionId || collectionId.length > 40)
    return { status: "error", message: "Koleksiyon secin." };

  // 1) ürün var mı (soft-delete dahil kontrol)?
  const product = await prisma.product.findFirst({
    where: { id: productId, deletedAt: null },
    select: { id: true, name: true },
  });
  if (!product) return { status: "error", message: "Urun bulunamadi." };

  // 2) koleksiyon aktif mi?
  const collection = await prisma.collection.findFirst({
    where: { id: collectionId, deletedAt: null, isActive: true },
    select: { id: true, slug: true, name: true },
  });
  if (!collection) return { status: "error", message: "Koleksiyon bulunamadi." };

  try {
    // 3) ilişkiyi kur (createMany unique constraint'e takılırsa güvenle onlar).
    await prisma.productCollection.create({
      data: { productId, collectionId },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_ASSIGNED_TO_COLLECTION",
      entityType: "Product",
      entityId: productId,
      newValue: { collectionId, collectionSlug: collection.slug },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath(`/urunler/${productId}`);
    revalidatePath(`/koleksiyon/${collection.slug}`);
    revalidatePath(`/koleksiyon/${collection.slug}/urunler`);
    return {
      status: "success",
      message: `${product.name} → ${collection.name} koleksiyonuna atandı.`,
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        status: "error",
        message: "Bu urun zaten bu koleksiyona ait.",
      };
    }
    console.error("[assign-collection] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function removeCollectionAction(
  _prev: CollectionAssignState,
  formData: FormData,
): Promise<CollectionAssignState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const productId = String(formData.get("productId") ?? "");
  if (!productId || productId.length > 40)
    return { status: "error", message: GENERIC_ERROR };

  const collectionId = String(formData.get("collectionId") ?? "");
  if (!collectionId || collectionId.length > 40)
    return { status: "error", message: "Koleksiyon secin." };

  const rel = await prisma.productCollection.findFirst({
    where: { productId, collectionId },
  });
  if (!rel) return { status: "error", message: "İlişki bulunamadi." };

  await prisma.productCollection.delete({ where: { productId_collectionId: { productId, collectionId } } });

  const product = await prisma.product.findFirst({
    where: { id: productId },
    select: { name: true },
  });
  const collection = await prisma.collection.findFirst({
    where: { id: collectionId },
    select: { slug: true, name: true },
  });

  await logAuditEvent({
    actorId: admin.user.id,
    action: "PRODUCT_REMOVED_FROM_COLLECTION",
    entityType: "Product",
    entityId: productId,
    oldValue: { collectionId, collectionSlug: collection?.slug },
    ipAddress: ip,
    userAgent,
  });

  if (collection) {
    revalidatePath(`/koleksiyon/${collection.slug}`);
    revalidatePath(`/koleksiyon/${collection.slug}/urunler`);
  }
  revalidatePath(`/urunler/${productId}`);

  return {
    status: "success",
    message: `${product?.name ?? "Ürün"} koleksiyondan çıkarıldı.`,
  };
}