"use server";

import { prisma, Prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { randomBytes } from "node:crypto";
import {
  requireAdmin,
  simpleProductSchema,
  slugify,
  getClientIp,
  getUserAgent,
  logAuditEvent,
} from "@telif-eticaret/core";

// ============================================================
//  BASIT URUN YONETIMI — dokuman 7 / 28 / 29 / 30
//
//  NEDEN AYRI DOSYA
//
//  actions.ts tam formun action'larini tutar: varyant, SEO,
//  ustu cizili fiyat, gorsel sirasi, koleksiyon atamasi.
//  Bunlar KALDIRILMADI — gelismis islemler icin hala gerekli.
//
//  Buradaki action'lar gunluk isi hedefler: bir urun ekle,
//  fiyatini degistir, yayindan kaldir. Yonetici bu ekranda
//  varyant kavramiyla hic karsilasmaz.
//
//  VARYANT MESELESI
//
//  (Telif)-ETicaret-Sitesi'te sepet, siparis ve stok rezervasyonu ProductVariant
//  uzerinden calisir; urunun kendisinin stogu yoktur. Basit
//  formu "urunun stogu" gibi gostermek icin, kaydederken
//  arka planda TEK bir varsayilan varyant aciyoruz.
//
//  Urunun birden fazla varyanti varsa (renk/beden) basit form
//  fiyat ve stoga DOKUNMAZ; o urun gelismis panelden yonetilir.
//  Aksi halde tek bir "stok" alani, uc varyantin stogunu
//  sessizce ezerdi.
//
//  ARAYUZ SOZLESMESI
//    createSimpleProductAction(_, fd)   name="name" "sku" "categoryId"
//                                       "brandId" "price" "stock"
//                                       "imageUrl" "shortDesc" "description"
//                                       "atelierPart" "isActive" "isFeatured"
//    updateSimpleProductAction(_, fd)   yukaridakiler + name="id"
//    duplicateProductAction(fd)         name="id"
//    deleteProductAction(fd)            name="id"          (soft-delete/arsivle)
//    restoreProductAction(fd)           name="id"          (arsivden geri al)
//    permanentlyDeleteProductAction(fd) name="id"          (KESIN sil — yalnizca arsivli urun)
//    toggleProductActiveAction(fd)      name="id"
//    reorderProductsAction(fd)          name="ids" (virgulle ayrilmis)
// ============================================================

export type SimpleProductState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[]>;
    }
  | { status: "success"; message: string; productId?: string };

/** Onay penceresinden cagrilan action'larin ortak donus tipi. */
export type ActionResult = { ok: boolean; message: string };

const GENERIC_ERROR = "İşlem tamamlanamadı. Lütfen tekrar deneyin.";

/** Varsayilan varyantin adi. Musteri tarafinda tek varyantli urunlerde gorunmez. */
const DEFAULT_VARIANT_NAME = "Standart";

/** Tek seferde siralanabilecek en fazla urun — sinirsiz liste DoS yuzeyidir. */
const MAX_REORDER = 500;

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

/**
 * Formdan gelen ham degerleri sema girdisine cevirir.
 *
 * Checkbox'larin FormData davranisi tuzaklidir: isaretli
 * degilse alan HIC GONDERILMEZ. Bu yuzden "!== 'off'" degil,
 * acikca "=== 'on'" kontrolu yapiyoruz ve formda gizli bir
 * esdeger alan tutuyoruz (bkz. product-form.tsx).
 */
function readForm(formData: FormData) {
  return {
    name: formData.get("name"),
    nameRu: formData.get("nameRu") ?? "",
    nameEn: formData.get("nameEn") ?? "",
    nameAr: formData.get("nameAr") ?? "",
    slug: formData.get("slug") || undefined,
    sku: formData.get("sku") ?? "",
    shortDesc: formData.get("shortDesc") ?? "",
    shortDescRu: formData.get("shortDescRu") ?? "",
    shortDescEn: formData.get("shortDescEn") ?? "",
    shortDescAr: formData.get("shortDescAr") ?? "",
    description: formData.get("description") ?? "",
    descriptionRu: formData.get("descriptionRu") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    descriptionAr: formData.get("descriptionAr") ?? "",
    categoryId: formData.get("categoryId"),
    brandId: formData.get("brandId") ?? "",
    price: formData.get("price"),
    stock: formData.get("stock") ?? 0,
    imageUrl: formData.get("imageUrl") ?? "",
    atelierPart: formData.get("atelierPart") ?? "",
    isActive: formData.get("isActive") === "on",
    isFeatured: formData.get("isFeatured") === "on",
    isDiscount: formData.get("isDiscount") === "on",
    isPopular: formData.get("isPopular") === "on",
    isNew: formData.get("isNew") === "on",
  };
}

/**
 * Benzersiz SKU uretir.
 *
 * Yonetici kod girmezse urun adindan turetilir; sonuna
 * rastgele bir ek gelir. Ek olmadan "TELIF_ETICARET-KUPA" adli
 * ikinci bir urun eklenemezdi.
 *
 * skuSchema deseni: yalnizca A-Z, 0-9 ve tire.
 */
function generateSku(name: string): string {
  const base = slugify(name).toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
  const suffix = randomBytes(3).toString("hex").toUpperCase();
  return base ? `${base}-${suffix}` : `URUN-${suffix}`;
}

/**
 * Kategori icindeki bir sonraki sira numarasi.
 *
 * Yeni urun listenin SONUNA eklenir. Basa eklemek, yoneticinin
 * ozenle duzenledigi sirayi her yeni urunde bozardi.
 */
async function nextSortOrder(categoryId: string): Promise<number> {
  const last = await prisma.product.findFirst({
    where: { categoryId, deletedAt: null },
    orderBy: { sortOrder: "desc" },
    select: { sortOrder: true },
  });
  return (last?.sortOrder ?? -1) + 1;
}

/** Kategori var mi ve arsivlenmis mi? */
async function assertCategory(categoryId: string): Promise<boolean> {
  const found = await prisma.category.findFirst({
    where: { id: categoryId, deletedAt: null },
    select: { id: true },
  });
  return Boolean(found);
}

/** Musteri tarafindaki ilgili sayfalari tazeler. */
function revalidateStorefront(slug?: string) {
  revalidatePath("/urunler");
  revalidatePath("/atolye");
  revalidatePath("/");
  if (slug) revalidatePath(`/urun/${slug}`);
}

// ============================================================
//  OLUSTUR
// ============================================================

export async function createSimpleProductAction(
  _prev: SimpleProductState,
  formData: FormData,
): Promise<SimpleProductState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = simpleProductSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formu kontrol edin.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const d = parsed.data;

  try {
    if (!(await assertCategory(d.categoryId))) {
      return { status: "error", message: "Kategori bulunamadı." };
    }

    const brandId = orNull(d.brandId);
    if (brandId) {
      const brand = await prisma.brand.findFirst({
        where: { id: brandId, deletedAt: null },
        select: { id: true },
      });
      if (!brand) return { status: "error", message: "Marka bulunamadı." };
    }

    const slug = d.slug ?? slugify(d.name);
    const sku = d.sku && d.sku.length >= 3 ? d.sku : generateSku(d.name);
    const price = toDecimal(d.price);
    const sortOrder = await nextSortOrder(d.categoryId);

    // ------------------------------------------------------
    //  Urun, varsayilan varyant ve gorsel TEK ISLEMDE yazilir.
    //
    //  Ayri ayri yazilsaydi ve varyant olusturma basarisiz
    //  olsaydi, ortada varyanti olmayan bir urun kalirdi:
    //  panelde gorunur, sepete EKLENEMEZ. Boyle bir urunun
    //  neden calismadigini anlamak cok zordur.
    // ------------------------------------------------------
    const created = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          name: d.name,
          nameRu: orNull(d.nameRu),
          nameEn: orNull(d.nameEn),
          nameAr: orNull(d.nameAr),
          slug,
          shortDesc: orNull(d.shortDesc),
          shortDescRu: orNull(d.shortDescRu),
          shortDescEn: orNull(d.shortDescEn),
          shortDescAr: orNull(d.shortDescAr),
          description: orNull(d.description),
          descriptionRu: orNull(d.descriptionRu),
          descriptionEn: orNull(d.descriptionEn),
          descriptionAr: orNull(d.descriptionAr),
          basePrice: price,
          categoryId: d.categoryId,
          brandId,
          isActive: d.isActive,
          isFeatured: d.isFeatured,
          isDiscount: d.isDiscount,
          isPopular: d.isPopular,
          isNew: d.isNew,
          atelierPart: d.atelierPart ? d.atelierPart : null,
          sortOrder,
        },
        select: { id: true, name: true, slug: true },
      });

      await tx.productVariant.create({
        data: {
          productId: product.id,
          sku,
          name: DEFAULT_VARIANT_NAME,
          price,
          stock: d.stock,
          isActive: d.isActive,
        },
      });

      if (d.imageUrl) {
        await tx.productImage.create({
          data: {
            productId: product.id,
            url: d.imageUrl,
            altText: d.name.slice(0, 200),
            sortOrder: 0,
          },
        });
      }

      return product;
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_CREATED",
      entityType: "Product",
      entityId: created.id,
      newValue: {
        name: created.name,
        slug: created.slug,
        sku,
        price: d.price,
        stock: d.stock,
        categoryId: d.categoryId,
      },
      ipAddress: ip,
      userAgent,
    });

    revalidateStorefront(created.slug);

    return {
      status: "success",
      message: `"${created.name}" oluşturuldu.`,
      productId: created.id,
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        status: "error",
        message: "Bu adres veya ürün kodu zaten kullanılıyor.",
      };
    }
    console.error("[simple-product:create] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  GUNCELLE
// ============================================================

export async function updateSimpleProductAction(
  _prev: SimpleProductState,
  formData: FormData,
): Promise<SimpleProductState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) {
    return { status: "error", message: GENERIC_ERROR };
  }

  const parsed = simpleProductSchema.safeParse(readForm(formData));

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formu kontrol edin.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const d = parsed.data;

  try {
    const before = await prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        slug: true,
        basePrice: true,
        categoryId: true,
        brandId: true,
        isActive: true,
        isFeatured: true,
        atelierPart: true,
        variants: {
          where: { deletedAt: null },
          select: { id: true, sku: true, stock: true },
          orderBy: { createdAt: "asc" },
        },
        images: {
          select: { id: true, url: true },
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    if (!before) return { status: "error", message: "Ürün bulunamadı." };

    if (!(await assertCategory(d.categoryId))) {
      return { status: "error", message: "Kategori bulunamadı." };
    }

    const brandId = orNull(d.brandId);
    if (brandId) {
      const brand = await prisma.brand.findFirst({
        where: { id: brandId, deletedAt: null },
        select: { id: true },
      });
      if (!brand) return { status: "error", message: "Marka bulunamadı." };
    }

    const price = toDecimal(d.price);

    // Tek varyantli urun basit ekrandan yonetilebilir.
    // Coklu varyantli urunun fiyat/stok bilgisi burada
    // DEGISTIRILMEZ (bkz. dosya basindaki not).
    const singleVariant =
      before.variants.length === 1 ? before.variants[0] : null;

    // Kategori degistiyse urun yeni kategorinin SONUNA eklenir;
    // eski siradaki yeri artik anlamsiz.
    const categoryChanged = before.categoryId !== d.categoryId;
    const sortOrder = categoryChanged
      ? await nextSortOrder(d.categoryId)
      : undefined;

    await prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          name: d.name,
          nameRu: orNull(d.nameRu),
          nameEn: orNull(d.nameEn),
          nameAr: orNull(d.nameAr),
          slug: d.slug ?? slugify(d.name),
          shortDesc: orNull(d.shortDesc),
          shortDescRu: orNull(d.shortDescRu),
          shortDescEn: orNull(d.shortDescEn),
          shortDescAr: orNull(d.shortDescAr),
          description: orNull(d.description),
          descriptionRu: orNull(d.descriptionRu),
          descriptionEn: orNull(d.descriptionEn),
          descriptionAr: orNull(d.descriptionAr),
          basePrice: price,
          categoryId: d.categoryId,
          brandId,
          isActive: d.isActive,
          isFeatured: d.isFeatured,
          isDiscount: d.isDiscount,
          isPopular: d.isPopular,
          isNew: d.isNew,
          atelierPart: d.atelierPart ? d.atelierPart : null,
          ...(sortOrder !== undefined ? { sortOrder } : {}),
        },
      });

      if (singleVariant) {
        await tx.productVariant.update({
          where: { id: singleVariant.id },
          data: {
            price,
            stock: d.stock,
            isActive: d.isActive,
            // SKU yalnizca yonetici bir deger girdiyse degisir.
            // Bos birakilmasi "kodu sil" demek DEGILDIR; mevcut
            // kod barkod sistemlerinde kullaniliyor olabilir.
            ...(d.sku && d.sku.length >= 3 ? { sku: d.sku } : {}),
          },
        });
      }

      // ----------------------------------------------------
      //  GORSEL
      //
      //  Basit ekran TEK gorsel yonetir: listedeki ilki.
      //  Diger gorseller (varsa) korunur — gelismis panelden
      //  eklenmis olabilirler ve burada silinmeleri surpriz olur.
      // ----------------------------------------------------
      const first = before.images[0];

      if (d.imageUrl) {
        if (first) {
          if (first.url !== d.imageUrl) {
            await tx.productImage.update({
              where: { id: first.id },
              data: { url: d.imageUrl, altText: d.name.slice(0, 200) },
            });
          }
        } else {
          await tx.productImage.create({
            data: {
              productId: id,
              url: d.imageUrl,
              altText: d.name.slice(0, 200),
              sortOrder: 0,
            },
          });
        }
      } else if (first) {
        // Alan bosaltildiysa gorsel baglantisi kaldirilir.
        // Medya kutuphanesindeki DOSYA silinmez: baska
        // urunlerde de kullaniliyor olabilir.
        await tx.productImage.delete({ where: { id: first.id } });
      }
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: id,
      oldValue: {
        name: before.name,
        price: before.basePrice.toFixed(2),
        categoryId: before.categoryId,
        isActive: before.isActive,
        stock: singleVariant?.stock ?? null,
      },
      newValue: {
        name: d.name,
        price: d.price,
        categoryId: d.categoryId,
        isActive: d.isActive,
        stock: singleVariant ? d.stock : null,
      },
      ipAddress: ip,
      userAgent,
    });

    revalidateStorefront(before.slug);
    revalidateStorefront(d.slug ?? slugify(d.name));
    revalidatePath(`/urunler/${id}`);

    return {
      status: "success",
      message: singleVariant
        ? "Ürün güncellendi."
        : "Ürün güncellendi. Fiyat ve stok, varyant panelinden yönetiliyor.",
      productId: id,
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        status: "error",
        message: "Bu adres veya ürün kodu zaten kullanılıyor.",
      };
    }
    console.error("[simple-product:update] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  KOPYALA — dokuman 29
//
//  id, createdAt ve updatedAt KOPYALANMAZ; bunlar sistem
//  alanlaridir. Kopya PASIF baslar ve stogu SIFIRDIR:
//  yanlislikla yayina cikmis, stogu yanlis bir urun
//  satisa acilmasin.
// ============================================================

export async function duplicateProductAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { ok: false, message: GENERIC_ERROR };

  try {
    const source = await prisma.product.findFirst({
      where: { id, deletedAt: null },
      select: {
        name: true,
        shortDesc: true,
        description: true,
        basePrice: true,
        compareAtPrice: true,
        categoryId: true,
        brandId: true,
        atelierPart: true,
        metaTitle: true,
        metaDescription: true,
        isDiscount: true,
        isPopular: true,
        isNew: true,
        images: {
          select: { url: true, altText: true, sortOrder: true },
          orderBy: { sortOrder: "asc" },
        },
        variants: {
          where: { deletedAt: null },
          select: { name: true, colorName: true, sizeName: true, price: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!source) return { ok: false, message: "Ürün bulunamadı." };

    const name = `${source.name} (kopya)`.slice(0, 150);
    const base = slugify(name);
    const sortOrder = await nextSortOrder(source.categoryId);

    for (let attempt = 0; attempt < 5; attempt++) {
      const slug = `${base}${attempt === 0 ? "" : `-${attempt + 1}`}`.slice(0, 120);

      try {
        const created = await prisma.$transaction(async (tx) => {
          const product = await tx.product.create({
            data: {
              name,
              slug,
              shortDesc: source.shortDesc,
              description: source.description,
              basePrice: source.basePrice,
              compareAtPrice: source.compareAtPrice,
              categoryId: source.categoryId,
              brandId: source.brandId,
              atelierPart: source.atelierPart,
              metaTitle: source.metaTitle,
              metaDescription: source.metaDescription,
              isDiscount: source.isDiscount,
              isPopular: source.isPopular,
              isNew: source.isNew,
              sortOrder,
              // Kopya PASIF baslar ve vitrine cikmaz.
              isActive: false,
              isFeatured: false,
            },
            select: { id: true, name: true },
          });

          // Varyantlar kopyalanir ama SKU'lari yenidir:
          // SKU benzersiz olmak zorunda ve barkod sistemleri
          // ayni kodu iki urunde kabul etmez.
          const variants = source.variants.length
            ? source.variants
            : [
                {
                  name: DEFAULT_VARIANT_NAME,
                  colorName: null,
                  sizeName: null,
                  price: source.basePrice,
                },
              ];

          for (const v of variants) {
            await tx.productVariant.create({
              data: {
                productId: product.id,
                sku: generateSku(name),
                name: v.name,
                colorName: v.colorName,
                sizeName: v.sizeName,
                price: v.price,
                // Stok KOPYALANMAZ: kopya urunun fiziksel
                // stogu yoktur, sayilmadan satisa acilmasin.
                stock: 0,
                isActive: false,
              },
            });
          }

          // Gorseller yalnizca URL olarak kopyalanir; dosya
          // cogaltilmaz. Ayni medya kaydi iki urunde kullanilir.
          for (const img of source.images) {
            await tx.productImage.create({
              data: {
                productId: product.id,
                url: img.url,
                altText: img.altText,
                sortOrder: img.sortOrder,
              },
            });
          }

          return product;
        });

        await logAuditEvent({
          actorId: admin.user.id,
          action: "PRODUCT_DUPLICATED",
          entityType: "Product",
          entityId: created.id,
          oldValue: { sourceId: id },
          newValue: { name: created.name, slug },
          ipAddress: ip,
          userAgent,
        });

        revalidatePath("/urunler");
        return {
          ok: true,
          message: `"${created.name}" oluşturuldu (pasif, stok 0).`,
        };
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // Slug veya SKU cakisti — bir sonraki eki dene.
      }
    }

    return {
      ok: false,
      message: "Kopya oluşturulamadı. Ürün adını değiştirip tekrar deneyin.",
    };
  } catch (error) {
    console.error("[simple-product:duplicate] Hata:", error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

// ============================================================
//  SIL — MADDE 6.1 (soft delete)
//
//  Urun FIZIKSEL OLARAK SILINMEZ. Gecmis siparislerin
//  kalemleri varyantlara bagli; kayit gercekten silinseydi
//  eski faturalar ve raporlar bozulurdu.
//
//  Silinen urun: her yerden kaybolur, varyantlari pasiflenir
//  ve acik sepetlerden CIKARILIR (musteri odeme adiminda
//  satin alinamayan bir urunle karsilasmasin).
// ============================================================

export async function deleteProductAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { ok: false, message: GENERIC_ERROR };

  try {
    const product = await prisma.product.findFirst({
      where: { id, deletedAt: null },
      select: { name: true, slug: true },
    });

    if (!product) return { ok: false, message: "Ürün bulunamadı." };

    const now = new Date();

    await prisma.$transaction([
      prisma.product.update({
        where: { id },
        data: { deletedAt: now, isActive: false, isFeatured: false },
      }),
      prisma.productVariant.updateMany({
        where: { productId: id, deletedAt: null },
        data: { deletedAt: now, isActive: false },
      }),
      prisma.cartItem.deleteMany({ where: { variant: { productId: id } } }),
    ]);

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_ARCHIVED",
      entityType: "Product",
      entityId: id,
      newValue: { name: product.name, deletedAt: now.toISOString() },
      ipAddress: ip,
      userAgent,
    });

    revalidateStorefront(product.slug);
    return { ok: true, message: `"${product.name}" silindi.` };
  } catch (error) {
    console.error("[simple-product:delete] Hata:", error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

// ============================================================
//  GERI AL
//
//  Silme soft-delete oldugu icin geri alinabilir. Urun PASIF
//  olarak doner: yonetici fiyat ve stogunu kontrol edip
//  yayina kendisi alsin. Dogrudan yayina donseydi, aylar once
//  silinmis bir urun yanlis fiyatla satista gorunurdu.
//
//  Varyantlar da geri alinir; aksi halde urun listede gorunur
//  ama sepete eklenemezdi.
// ============================================================

export async function restoreProductAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { ok: false, message: GENERIC_ERROR };

  try {
    const product = await prisma.product.findUnique({
      where: { id },
      select: { name: true, slug: true, deletedAt: true, categoryId: true },
    });

    if (!product) return { ok: false, message: "Ürün bulunamadı." };
    if (!product.deletedAt) {
      return { ok: false, message: "Bu ürün zaten listede." };
    }

    // Kategorisi silinmisse urun sahipsiz doner ve musteri
    // tarafinda listelenemez. Once kategoriyi geri almali.
    const category = await prisma.category.findFirst({
      where: { id: product.categoryId, deletedAt: null },
      select: { id: true },
    });

    if (!category) {
      return {
        ok: false,
        message: "Ürünün kategorisi silinmiş. Önce kategoriyi geri alın.",
      };
    }

    await prisma.$transaction([
      prisma.product.update({
        where: { id },
        data: { deletedAt: null, isActive: false, isFeatured: false },
      }),
      prisma.productVariant.updateMany({
        where: { productId: id },
        data: { deletedAt: null, isActive: false },
      }),
    ]);

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_RESTORED",
      entityType: "Product",
      entityId: id,
      newValue: { name: product.name, isActive: false },
      ipAddress: ip,
      userAgent,
    });

    revalidateStorefront(product.slug);
    return {
      ok: true,
      message: `"${product.name}" geri alındı (pasif). Kontrol edip yayına alın.`,
    };
  } catch (error) {
    console.error("[simple-product:restore] Hata:", error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

// ============================================================
//  KESIN SIL — Enes talebi
//
//  deleteProductAction (yukarida) SOFT-DELETE yapar: urun
//  arsivlenir ama DB'de KALIR. Bu, hem markanin "urun sayisi"
//  hem medya "kullanimda" kontrolu gibi yerlerde kafa karistirdi
//  ("urunu sildim ama hala goruyorum") — o sayaclar bu oturumda
//  ayrica duzeltildi, ama bazen gercekten FIZIKSEL olarak yok
//  etmek istenir (yanlislikla eklenmis bir test urunu gibi).
//
//  Bu yuzden yalnizca ZATEN ARSIVLENMIS (deletedAt dolu) bir
//  urune uygulanabilir — "Silinmişler dahil" filtresinden
//  gelinir. ProductVariant/ProductImage/Favorite/BackInStockAlert
//  Cascade ile otomatik gider (schema.prisma). OrderItem ise
//  ProductVariant'a onDelete BELIRTILMEDEN bagli — yani bu urun
//  hic siparis edilmemisse silinir, edilmisse veritabani P2003
//  ile REDDEDER (asagida yakalaniyor) ve gecmis siparisler
//  korunur.
// ============================================================

export async function permanentlyDeleteProductAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { ok: false, message: GENERIC_ERROR };

  try {
    const product = await prisma.product.findUnique({
      where: { id },
      select: { name: true, slug: true, deletedAt: true },
    });

    if (!product) return { ok: false, message: "Ürün bulunamadı." };

    if (!product.deletedAt) {
      return {
        ok: false,
        message:
          "Kesin silme yalnızca önce silinmiş (arşivlenmiş) ürünlerde yapılabilir.",
      };
    }

    await prisma.product.delete({ where: { id } });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_PERMANENTLY_DELETED",
      entityType: "Product",
      entityId: id,
      oldValue: { name: product.name, slug: product.slug },
      ipAddress: ip,
      userAgent,
    });

    return { ok: true, message: `"${product.name}" kalıcı olarak silindi.` };
  } catch (error) {
    // P2003 — yabanci anahtar kisiti: bu urunun bir varyanti
    // gecmis bir siparisde (OrderItem) kullanilmis. Fatura ve
    // sipariş kayıtlarını bozmamak için silme reddedilir.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2003"
    ) {
      return {
        ok: false,
        message:
          "Bu ürün geçmişte sipariş edilmiş; sipariş kayıtları bozulmasın diye kalıcı olarak silinemez.",
      };
    }
    console.error("[simple-product:permanent-delete] Hata:", error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

// ============================================================
//  DURUM DEGISTIR — dokuman 5
// ============================================================

export async function toggleProductActiveAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { ok: false, message: GENERIC_ERROR };

  try {
    const current = await prisma.product.findFirst({
      where: { id, deletedAt: null },
      select: { isActive: true, name: true, slug: true },
    });

    if (!current) return { ok: false, message: "Ürün bulunamadı." };

    // Yeni durum client'tan GELMEZ, mevcut durumdan hesaplanir.
    // Aksi halde eski bir sekmeden gelen istek, yoneticinin
    // az once yaptigi degisikligi sessizce geri alirdi.
    const next = !current.isActive;

    await prisma.$transaction([
      prisma.product.update({
        where: { id },
        data: { isActive: next, ...(next ? {} : { isFeatured: false }) },
      }),
      // Varyantlar da urunle birlikte kapanir: aksi halde
      // urun pasif ama varyanti aktif kalir ve dogrudan
      // varyant id'siyle sepete eklenebilirdi.
      prisma.productVariant.updateMany({
        where: { productId: id, deletedAt: null },
        data: { isActive: next },
      }),
    ]);

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_UPDATED",
      entityType: "Product",
      entityId: id,
      oldValue: { isActive: current.isActive },
      newValue: { isActive: next },
      ipAddress: ip,
      userAgent,
    });

    revalidateStorefront(current.slug);
    return {
      ok: true,
      message: next
        ? `"${current.name}" yayına alındı.`
        : `"${current.name}" yayından kaldırıldı.`,
    };
  } catch (error) {
    console.error("[simple-product:toggle] Hata:", error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

// ============================================================
//  SIRALAMA — dokuman 6
//
//  Surukle-birak sonucu yeni sira TAMAMEN gonderilir; tek tek
//  "yukari/asagi" istegi degil. Boylece sunucu tarafinda
//  ara durum olusmaz: ya tum sira yazilir ya da hicbiri.
// ============================================================

export async function reorderProductsAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const categoryId = String(formData.get("categoryId") ?? "");
  const raw = String(formData.get("ids") ?? "");

  if (!categoryId || categoryId.length > 40) {
    return { ok: false, message: GENERIC_ERROR };
  }

  const ids = raw
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s.length > 0 && s.length <= 40);

  if (ids.length === 0) return { ok: false, message: GENERIC_ERROR };

  if (ids.length > MAX_REORDER) {
    return {
      ok: false,
      message: "Tek seferde bu kadar ürün sıralanamaz.",
    };
  }

  // Ayni id birden fazla gonderilmis olabilir (bozuk istemci
  // ya da kasitli). Tekrarlar sirayi bozar.
  if (new Set(ids).size !== ids.length) {
    return { ok: false, message: GENERIC_ERROR };
  }

  try {
    // ------------------------------------------------------
    //  IDOR KORUMASI
    //
    //  Gonderilen her id'nin GERCEKTEN bu kategoriye ait
    //  oldugu dogrulanir. Aksi halde istegi elle degistiren
    //  biri baska kategorinin urunlerinin sirasini bozabilirdi.
    //  Panel admin'e aciktir, ama yetki "her seyi yapabilir"
    //  demek degildir: istek yine de tutarli olmali.
    // ------------------------------------------------------
    const owned = await prisma.product.findMany({
      where: { id: { in: ids }, categoryId, deletedAt: null },
      select: { id: true },
    });

    if (owned.length !== ids.length) {
      return {
        ok: false,
        message: "Liste değişmiş. Sayfayı yenileyip tekrar deneyin.",
      };
    }

    // Tum guncellemeler tek islemde: yarim kalmis bir sira
    // (bazi urunler yeni, bazilari eski numarada) listeyi
    // ongorulemez hale getirirdi.
    await prisma.$transaction(
      ids.map((id, index) =>
        prisma.product.update({
          where: { id },
          data: { sortOrder: index },
        }),
      ),
    );

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_REORDERED",
      entityType: "Category",
      entityId: categoryId,
      newValue: { count: ids.length },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/urunler");
    revalidatePath("/");
    return { ok: true, message: "Sıralama kaydedildi." };
  } catch (error) {
    console.error("[simple-product:reorder] Hata:", error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

// ============================================================
//  LISTELEME — dokuman 4 / 5
//
//  Iki farkli kip, tek fonksiyon:
//
//   1. KATEGORI SECILI  → o kategorinin TUM urunleri, sira
//      numarasina gore, sayfalama YOK.
//
//      Sayfalama ile surukle-birak bir arada calismaz:
//      2. sayfadaki urunleri siralamak, 1. sayfadaki
//      numaralarla cakisir ve sira sessizce bozulur.
//      Kategori basina urun sayisi zaten yonetilebilir
//      buyuklukte; tavan yine de var (MAX_IN_CATEGORY).
//
//   2. KATEGORI YOK ("Tümü") → sayfalanmis liste, en yeni
//      ustte. Bu kipte siralama KAPALIDIR (arayuz de
//      surukleme tutamagini gostermez).
// ============================================================

const PAGE_SIZE = 30;
const MAX_IN_CATEGORY = 500;

export type CatalogProduct = {
  id: string;
  name: string;
  slug: string;
  sku: string | null;
  price: string;
  stock: number;
  isActive: boolean;
  isFeatured: boolean;
  badges: { discount: boolean; popular: boolean; isNew: boolean };
  sortOrder: number;
  imageUrl: string | null;
  categoryName: string;
  /** Kategorinin bagli oldugu sayfa. null ise kategori sayfasiz. */
  pageName: string | null;
  variantCount: number;
  archived: boolean;
};

export async function listCatalogProducts(input: {
  categoryId?: string;
  query?: string;
  includeArchived?: boolean;
  page?: number;
}) {
  await requireAdmin();

  // Girdi client'tan geliyor; sinirlari BURADA uyguluyoruz.
  const categoryId =
    input.categoryId && input.categoryId.length <= 40
      ? input.categoryId
      : undefined;

  const query = input.query?.trim().slice(0, 100) || undefined;
  const includeArchived = input.includeArchived === true;
  const page = Math.min(Math.max(1, Math.floor(input.page ?? 1)), 400);

  const sorted = Boolean(categoryId);

  const where: Prisma.ProductWhereInput = {
    ...(includeArchived ? {} : { deletedAt: null }),
    ...(categoryId ? { categoryId } : {}),
    ...(query
      ? {
          OR: [
            { name: { contains: query, mode: "insensitive" as const } },
            { slug: { contains: query, mode: "insensitive" as const } },
            {
              variants: {
                some: { sku: { contains: query, mode: "insensitive" as const } },
              },
            },
          ],
        }
      : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      select: {
        id: true,
        name: true,
        slug: true,
        basePrice: true,
        isActive: true,
        isFeatured: true,
        isDiscount: true,
        isPopular: true,
        isNew: true,
        sortOrder: true,
        deletedAt: true,
        category: { select: { name: true, collection: { select: { name: true } } } },
        images: {
          select: { url: true },
          orderBy: { sortOrder: "asc" },
          take: 1,
        },
        variants: {
          where: { deletedAt: null },
          select: { sku: true, stock: true, price: true },
          orderBy: { createdAt: "asc" },
        },
      },
      orderBy: sorted
        ? [{ sortOrder: "asc" }, { createdAt: "asc" }]
        : [{ createdAt: "desc" }],
      // Kosullu yayilma (spread) yerine duz degerler:
      // Prisma'nin tip cikarimi yayilmis nesnede "take"i
      // sabit bir sayi sanip catisiyor.
      skip: sorted ? 0 : (page - 1) * PAGE_SIZE,
      take: sorted ? MAX_IN_CATEGORY : PAGE_SIZE,
    }),
    prisma.product.count({ where }),
  ]);

  const products: CatalogProduct[] = rows.map((p) => {
    const first = p.variants[0];

    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      // Tek varyantli urunde varyantin SKU'su urunun kodudur.
      // Coklu varyantta tek bir kod gostermek yaniltici olur.
      sku: p.variants.length === 1 ? (first?.sku ?? null) : null,
      // Decimal string'e cevrilir: JSON serilestirmesinde
      // hassasiyet kaybi olmasin (MADDE 1.4).
      price: (first?.price ?? p.basePrice).toFixed(2),
      stock: p.variants.reduce((sum, v) => sum + v.stock, 0),
      isActive: p.isActive,
      isFeatured: p.isFeatured,
      badges: {
        discount: p.isDiscount,
        popular: p.isPopular,
        isNew: p.isNew,
      },
      sortOrder: p.sortOrder,
      imageUrl: p.images[0]?.url ?? null,
      categoryName: p.category.name,
      pageName: p.category.collection?.name ?? null,
      variantCount: p.variants.length,
      archived: p.deletedAt !== null,
    };
  });

  return {
    products,
    total,
    page: sorted ? 1 : page,
    pageCount: sorted ? 1 : Math.max(1, Math.ceil(total / PAGE_SIZE)),
    /** Surukle-birak yalnizca tek kategori goruntulenirken acik. */
    sortable: sorted,
    /** Kategoride tavana ulasildi mi — arayuz uyarir. */
    truncated: sorted && total > MAX_IN_CATEGORY,
  };
}

// ============================================================
//  DUZENLEME FORMU ICIN TEK URUN
// ============================================================

export async function getSimpleProduct(productId: string) {
  await requireAdmin();

  if (!productId || productId.length > 40) return null;

  const p = await prisma.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      nameRu: true,
      nameEn: true,
      nameAr: true,
      slug: true,
      shortDesc: true,
      shortDescRu: true,
      shortDescEn: true,
      shortDescAr: true,
      description: true,
      descriptionRu: true,
      descriptionEn: true,
      descriptionAr: true,
      basePrice: true,
      categoryId: true,
      brandId: true,
      isActive: true,
      isFeatured: true,
      isDiscount: true,
      isPopular: true,
      isNew: true,
      atelierPart: true,
      deletedAt: true,
      // Formda "Sayfa" secimi kategori listesini filtreler;
      // duzenleme ekrani acilirken dogru sayfa secili gelmeli.
      category: { select: { collectionId: true } },
      images: {
        select: { url: true },
        orderBy: { sortOrder: "asc" },
        take: 1,
      },
      variants: {
        where: { deletedAt: null },
        select: { sku: true, stock: true, price: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!p) return null;

  const single = p.variants.length === 1 ? p.variants[0] : null;

  return {
    id: p.id,
    name: p.name,
    nameRu: p.nameRu,
    nameEn: p.nameEn,
    nameAr: p.nameAr,
    slug: p.slug,
    shortDesc: p.shortDesc,
    shortDescRu: p.shortDescRu,
    shortDescEn: p.shortDescEn,
    shortDescAr: p.shortDescAr,
    description: p.description,
    descriptionRu: p.descriptionRu,
    descriptionEn: p.descriptionEn,
    descriptionAr: p.descriptionAr,
    categoryId: p.categoryId,
    brandId: p.brandId,
    isActive: p.isActive,
    isFeatured: p.isFeatured,
    isDiscount: p.isDiscount,
    isPopular: p.isPopular,
    isNew: p.isNew,
    atelierPart: p.atelierPart,
    collectionId: p.category.collectionId,
    archived: p.deletedAt !== null,
    imageUrl: p.images[0]?.url ?? null,
    // Tek varyantli urunde fiyat varyanttan okunur: musteri
    // o fiyati odüyor. basePrice yalnizca varyant yoksa
    // yedek deger olarak kullanilir.
    price: (single?.price ?? p.basePrice).toFixed(2),
    sku: single?.sku ?? "",
    stock: single?.stock ?? 0,
    variantCount: p.variants.length,
    /** false ise fiyat/stok alanlari salt okunur gosterilir. */
    simpleEditable: p.variants.length <= 1,
  };
}
