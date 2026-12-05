"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  isSafeRelativePath,
  requireAdmin,
  getStorage,
  validateImage,
  generateSafeFilename,
  buildStoragePath,
  MAX_IMAGE_BYTES,
  getClientIp,
  getUserAgent,
  logAuditEvent,
} from "@telif-eticaret/core";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  --- ANA SAYFA KARTLARI ---
//  listHomeCardsAdmin()
//  toggleHomeCardAction(_, fd)   name="id"  (ac/kapat)
//  updateHomeCardAction(_, fd)   name="id" "description" "descriptionRu"
//                                "descriptionEn" "descriptionAr"
//                                "homeOrder" "customHref" "showOnHome"
//  uploadCardImageAction(_, fd)  name="id" "file"
//
//  --- URUN DURUMU ---
//  setProductAvailabilityAction(_, fd)  name="productId" "availability"
//  bulkSetAvailabilityAction(_, fd)     name="productIds" (JSON) "availability"
// ============================================================

export type HomeCardState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

const GENERIC_ERROR = "Islem tamamlanamadi.";

// ============================================================
//  ANA SAYFA KARTLARI — LISTE
// ============================================================

export async function listHomeCardsAdmin() {
  await requireAdmin();

  const collections = await prisma.collection.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      descriptionRu: true,
      descriptionEn: true,
      descriptionAr: true,
      imageUrl: true,
      cardImageUrl: true,
      customHref: true,
      isActive: true,
      showOnHome: true,
      homeOrder: true,
      /*
        Collection.products aslinda ProductCollection (join tablosu)
        — asil Product'a "product" alaniyla erisilir. deletedAt: null
        bu yuzden bir seviye ICERIDE (bkz. kategoriler/actions.ts::
        listCategories ayni yorum — silinmis urunler sayaca dahil
        olmamali).
      */
      _count: { select: { products: { where: { product: { deletedAt: null } } } } },
    },
    orderBy: [{ showOnHome: "desc" }, { homeOrder: "asc" }, { name: "asc" }],
    take: 50,
  });

  return collections;
}

// ============================================================
//  AC / KAPAT
// ============================================================

/**
 * Kartin acik/kapali durumunu degistirir.
 *
 * Kapaliyken ana sayfada "Yakinda" gorunur ve TIKLANAMAZ.
 * Koleksiyon sayfasi da erisilemez olur — musteri adresi
 * elle yazsa bile urunleri goremez (catalog/queries.ts
 * icindeki VISIBLE_PRODUCT kosulu isActive kontrol ediyor).
 */
export async function toggleHomeCardAction(
  _prev: HomeCardState,
  formData: FormData,
): Promise<HomeCardState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  try {
    const before = await prisma.collection.findUnique({
      where: { id },
      select: { name: true, isActive: true },
    });

    if (!before) return { status: "error", message: "Koleksiyon bulunamadi." };

    const next = !before.isActive;

    await prisma.collection.update({
      where: { id },
      data: { isActive: next },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: next ? "COLLECTION_OPENED" : "COLLECTION_CLOSED",
      entityType: "Collection",
      entityId: id,
      oldValue: { name: before.name, isActive: before.isActive },
      newValue: { isActive: next },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/koleksiyonlar");

    return {
      status: "success",
      message: next
        ? `"${before.name}" açıldı. Ana sayfada tıklanabilir.`
        : `"${before.name}" kapatıldı. Ana sayfada "Yakında" görünecek.`,
    };
  } catch (error) {
    console.error("[toggle-home-card] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  KART AYARLARI
// ============================================================

const cardSchema = z.object({
  id: z.string().min(1).max(40),
  description: z.string().trim().max(200).optional().or(z.literal("")),
  /*
    Cok dilli aciklama — Rusca/Ingilizce/Arapca. Bos birakilabilir;
    musteri zaman icinde doldurur. Storefront'ta hangi dilin
    gosterilecegi SONRAKI, ayrica onaylanacak bir asama (bkz.
    packages/db/prisma/schema.prisma Collection modelindeki yorum).
  */
  descriptionRu: z.string().trim().max(200).optional().or(z.literal("")),
  descriptionEn: z.string().trim().max(200).optional().or(z.literal("")),
  descriptionAr: z.string().trim().max(200).optional().or(z.literal("")),
  homeOrder: z.coerce.number().int().min(0).max(99).default(0),
  showOnHome: z.boolean().default(false),
  cardImageUrl: z.string().trim().max(500).optional().or(z.literal("")),
  /**
   * Ozel hedef — ATOLYE gibi koleksiyon olmayan kartlar icin.
   *
   * MADDE 28 (Open redirect) — Yalnizca GORELI yol kabul edilir.
   * Tam URL kabul edilseydi, yonetici hesabini ele geciren biri
   * ana sayfaya baska bir siteye yonlendiren kart koyabilirdi.
   */
  customHref: z
    .string()
    .trim()
    .max(200)
    .refine(
      (v) => v === "" || isSafeRelativePath(v),
      "Bağlantı '/' ile başlamalı (site içi adres).",
    )
    .optional()
    .or(z.literal("")),
});

export async function updateHomeCardAction(
  _prev: HomeCardState,
  formData: FormData,
): Promise<HomeCardState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = cardSchema.safeParse({
    id: formData.get("id"),
    description: formData.get("description") ?? "",
    descriptionRu: formData.get("descriptionRu") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    descriptionAr: formData.get("descriptionAr") ?? "",
    homeOrder: formData.get("homeOrder") ?? 0,
    showOnHome: formData.get("showOnHome") === "on",
    customHref: formData.get("customHref") ?? "",
    cardImageUrl: formData.get("cardImageUrl") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Lütfen formu kontrol edin.",
    };
  }

  const d = parsed.data;

  try {
    const before = await prisma.collection.findUnique({
      where: { id: d.id },
      select: {
        name: true,
        description: true,
        showOnHome: true,
        homeOrder: true,
        customHref: true,
      },
    });

    if (!before) return { status: "error", message: "Koleksiyon bulunamadi." };

    const updated = await prisma.collection.update({
      where: { id: d.id },
      data: {
        description: d.description || null,
        descriptionRu: d.descriptionRu || null,
        descriptionEn: d.descriptionEn || null,
        descriptionAr: d.descriptionAr || null,
        homeOrder: d.homeOrder,
        showOnHome: d.showOnHome,
        customHref: d.customHref || null,
        cardImageUrl: d.cardImageUrl || null,
      },
      select: {
        description: true,
        descriptionRu: true,
        descriptionEn: true,
        descriptionAr: true,
        showOnHome: true,
        homeOrder: true,
        customHref: true,
        cardImageUrl: true,
      },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "HOME_CARD_UPDATED",
      entityType: "Collection",
      entityId: d.id,
      oldValue: before,
      newValue: updated,
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/koleksiyonlar");
    return { status: "success", message: "Kart ayarları güncellendi." };
  } catch (error) {
    console.error("[update-home-card] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  KART GORSELI
// ============================================================

/**
 * Kart arka plan gorselini degistirir.
 *
 * Guvenlik kontrolleri urun gorseliyle AYNI (MADDE 10):
 * magic bytes dogrulamasi, boyut siniri, guvenli dosya adi.
 * Yonetici yukluyor olmasi kontrolleri gevsetmez.
 */
export async function uploadCardImageAction(
  _prev: HomeCardState,
  formData: FormData,
): Promise<HomeCardState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  const file = formData.get("file");

  if (!(file instanceof File) || file.size === 0) {
    return { status: "error", message: "Lütfen bir dosya seçin." };
  }

  if (file.size > MAX_IMAGE_BYTES) {
    return {
      status: "error",
      message: `Dosya boyutu en fazla ${MAX_IMAGE_BYTES / 1024 / 1024} MB olabilir.`,
    };
  }

  try {
    const collection = await prisma.collection.findFirst({
      where: { id, deletedAt: null },
      select: { id: true, name: true, cardImageUrl: true },
    });

    if (!collection) {
      return { status: "error", message: "Koleksiyon bulunamadi." };
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // Uzantiya ve Content-Type'a GUVENILMEZ.
    const validation = validateImage(buffer, file.type || undefined);

    if (!validation.ok) {
      await logAuditEvent({
        actorId: admin.user.id,
        action: "IMAGE_UPLOAD_REJECTED",
        entityType: "Collection",
        entityId: id,
        newValue: { reason: validation.message, size: buffer.length },
        ipAddress: ip,
        userAgent,
      });
      return { status: "error", message: validation.message };
    }

    const filename = generateSafeFilename(validation.extension);
    const path = buildStoragePath(`kartlar/${id}`, filename);

    const storage = await getStorage();

    const { url } = await storage.upload({
      path,
      body: buffer,
      contentType: validation.type,
      isPrivate: false,
    });

    await prisma.collection.update({
      where: { id },
      data: { cardImageUrl: url },
    });

    // Eski gorseli silmeye CALISIYORUZ ama hata yutuluyor:
    // yeni gorsel kaydedildi, eski dosyanin kalmasi
    // islevsel bir sorun degil. Temizlik isi halleder.
    if (collection.cardImageUrl) {
      try {
        const oldPath = new URL(collection.cardImageUrl).pathname
          .split("/public/")
          .pop();
        if (oldPath) await storage.delete(oldPath, false);
      } catch {
        /* yok say */
      }
    }

    await logAuditEvent({
      actorId: admin.user.id,
      action: "HOME_CARD_IMAGE_CHANGED",
      entityType: "Collection",
      entityId: id,
      oldValue: { cardImageUrl: collection.cardImageUrl },
      newValue: { path, type: validation.type, bytes: buffer.length },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/koleksiyonlar");
    return { status: "success", message: "Kart görseli güncellendi." };
  } catch (error) {
    console.error("[upload-card-image] Hata:", error);
    return { status: "error", message: "Görsel yüklenemedi." };
  }
}

// ============================================================
//  URUN SATIS DURUMU
// ============================================================

const availabilitySchema = z.object({
  productId: z.string().min(1).max(40),
  availability: z.enum([
    "IN_STOCK",
    "OUT_OF_STOCK",
    "UNAVAILABLE",
    "SPECIAL_ORDER",
  ]),
});

/**
 * Urunun satis durumunu degistirir.
 *
 * Bu karar STOK SAYISINDAN BAGIMSIZDIR:
 *   - Stokta 40 adet olsa bile UNAVAILABLE ise satilamaz
 *   - IN_STOCK olsa bile stok yoksa satilamaz
 *
 * Yonetici, stogu elle sifirlamadan urunu satistan
 * cekebilir; stok bilgisi bozulmaz.
 */
export async function setProductAvailabilityAction(
  _prev: HomeCardState,
  formData: FormData,
): Promise<HomeCardState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = availabilitySchema.safeParse({
    productId: formData.get("productId"),
    availability: formData.get("availability"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Geçersiz durum seçimi." };
  }

  const { productId, availability } = parsed.data;

  try {
    const before = await prisma.product.findUnique({
      where: { id: productId },
      select: { name: true, availability: true },
    });

    if (!before) return { status: "error", message: "Ürün bulunamadi." };

    await prisma.product.update({
      where: { id: productId },
      data: { availability },
    });

    // Satilamaz hale gelen urun SEPETLERDEN CIKARILIR.
    // Aksi halde musteri odemeye gecerken hata alir ve
    // neden olduğunu anlamaz.
    if (availability !== "IN_STOCK") {
      await prisma.cartItem.deleteMany({
        where: { variant: { productId } },
      });
    }

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_AVAILABILITY_CHANGED",
      entityType: "Product",
      entityId: productId,
      oldValue: { name: before.name, availability: before.availability },
      newValue: { availability },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/urunler");

    const labels: Record<string, string> = {
      IN_STOCK: "Satışta",
      OUT_OF_STOCK: "Tükendi",
      UNAVAILABLE: "Şu anda elimizde bulunmuyor",
      SPECIAL_ORDER: "Özel sipariş",
    };

    return {
      status: "success",
      message: `Durum "${labels[availability]}" olarak güncellendi.`,
    };
  } catch (error) {
    console.error("[set-availability] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

/**
 * Toplu durum degisikligi.
 *
 * Ust sinir var: tek istekte binlerce urun guncellemek
 * uzun kilit tutar ve zaman asimina ugrar.
 */
export async function bulkSetAvailabilityAction(
  _prev: HomeCardState,
  formData: FormData,
): Promise<HomeCardState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const availability = String(formData.get("availability") ?? "");

  if (
    !["IN_STOCK", "OUT_OF_STOCK", "UNAVAILABLE", "SPECIAL_ORDER"].includes(
      availability,
    )
  ) {
    return { status: "error", message: "Geçersiz durum." };
  }

  let ids: string[];
  try {
    const raw = JSON.parse(String(formData.get("productIds") ?? "[]"));
    ids = Array.isArray(raw)
      ? raw.filter((v): v is string => typeof v === "string" && v.length <= 40)
      : [];
  } catch {
    return { status: "error", message: GENERIC_ERROR };
  }

  if (ids.length === 0) {
    return { status: "error", message: "Ürün seçilmedi." };
  }

  if (ids.length > 200) {
    return {
      status: "error",
      message: "Tek seferde en fazla 200 ürün güncellenebilir.",
    };
  }

  try {
    const result = await prisma.product.updateMany({
      where: { id: { in: ids } },
      data: { availability: availability as never },
    });

    if (availability !== "IN_STOCK") {
      await prisma.cartItem.deleteMany({
        where: { variant: { productId: { in: ids } } },
      });
    }

    await logAuditEvent({
      actorId: admin.user.id,
      action: "PRODUCT_AVAILABILITY_BULK_CHANGED",
      entityType: "Product",
      entityId: "bulk",
      newValue: { availability, count: result.count },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/urunler");
    return {
      status: "success",
      message: `${result.count} ürünün durumu güncellendi.`,
    };
  } catch (error) {
    console.error("[bulk-availability] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}