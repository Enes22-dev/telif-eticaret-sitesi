"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import {
  requireAdmin,
  categorySchema,
  isReservedCategorySlug,
  slugify,
  getClientIp,
  getUserAgent,
  logAuditEvent,
} from "@telif-eticaret/core";

// ============================================================
//  KATEGORI YONETIMI — dokuman 2 / 3 / 34
//
//  Kategori agaci en fazla iki seviye derinlikte tutulur
//  (ana kategori → alt kategori). Daha derin bir agac
//  musteri tarafinda gezinmeyi zorlastirir ve yonetim
//  ekraninda kaybolmaya yol acar.
//
//  Marka ve koleksiyon islemleri BU DOSYADA DEGIL:
//    marka      → app/markalar/actions.ts
//    koleksiyon → app/koleksiyonlar/collection-actions.ts
//
//  ARAYUZ SOZLESMESI
//    createCategoryAction(_, fd)     name="name" "slug" "description"
//                                    "imageUrl" "parentId" "sortOrder"
//                                    "isActive" (checkbox)
//    updateCategoryAction(_, fd)     yukaridakiler + name="id"
//    duplicateCategoryAction(fd)     name="id"
//    deleteCategoryAction(fd)        name="id"
//    toggleCategoryActiveAction(fd)  name="id"
//    listCategories()
//
//  Donen durumlar: "idle" | "error" | "success"
//  fieldErrors alan bazli hatalari tasir.
// ============================================================

export type CatalogState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[]>;
    }
  | { status: "success"; message: string };

/** Onay penceresinden cagrilan action'larin ortak donus tipi. */
export type ActionResult = { ok: boolean; message: string };

const GENERIC_ERROR = "İşlem tamamlanamadı. Lütfen tekrar deneyin.";

/** Prisma benzersizlik ihlali mi? */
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

/** Bos string'i null'a cevirir — opsiyonel iliskiler icin. */
function orNull(v: string | undefined): string | null {
  return v && v.length > 0 ? v : null;
}


/**
 * Sayfa (koleksiyon) gercekten var mi?
 *
 * Client uydurma bir id gonderirse Prisma yabanci anahtar
 * hatasi verir; once kontrol edip anlamli mesaj donuyoruz.
 */
async function assertCollection(collectionId: string): Promise<boolean> {
  const found = await prisma.collection.findFirst({
    where: { id: collectionId, deletedAt: null },
    select: { id: true },
  });
  return Boolean(found);
}

/**
 * Slug adres yapisinda cakisiyor mu?
 *
 * /koleksiyon/<sayfa>/<kategori> adresinde "urunler" gibi
 * sabit alt sayfalar da var. Next.js sabit parcayi once
 * eslestirdigi icin o adla acilan kategori ASLA gorunmez.
 */
function reservedSlugError(slug: string): string | null {
  return isReservedCategorySlug(slug)
    ? `"${slug}" adresi sistem tarafindan kullaniliyor. Farkli bir slug secin.`
    : null;
}

// ============================================================
//  KATEGORI
// ============================================================

export async function createCategoryAction(
  _prev: CatalogState,
  formData: FormData,
): Promise<CatalogState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    nameRu: formData.get("nameRu") ?? "",
    nameEn: formData.get("nameEn") ?? "",
    nameAr: formData.get("nameAr") ?? "",
    slug: formData.get("slug") || undefined,
    description: formData.get("description") ?? "",
    descriptionRu: formData.get("descriptionRu") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    descriptionAr: formData.get("descriptionAr") ?? "",
    imageUrl: formData.get("imageUrl") ?? "",
    collectionId: formData.get("collectionId") ?? "",
    parentId: formData.get("parentId") ?? "",
    sortOrder: formData.get("sortOrder") ?? 0,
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
  const slug = d.slug ?? slugify(d.name);

  const reserved = reservedSlugError(slug);
  if (reserved) return { status: "error", message: reserved };

  try {
    // Ust kategori gercekten var mi? Client uydurma bir id
    // gonderirse Prisma yabanci anahtar hatasi verir; once
    // kontrol edip anlamli mesaj donuyoruz.
    const parentId = orNull(d.parentId);
    if (parentId) {
      const parent = await prisma.category.findUnique({
        where: { id: parentId },
        select: { id: true },
      });
      if (!parent) {
        return { status: "error", message: "Ust kategori bulunamadi." };
      }
    }

    const collectionId = orNull(d.collectionId);
    if (collectionId && !(await assertCollection(collectionId))) {
      return { status: "error", message: "Sayfa bulunamadi." };
    }

    const created = await prisma.category.create({
      data: {
        name: d.name,
        nameRu: orNull(d.nameRu),
        nameEn: orNull(d.nameEn),
        nameAr: orNull(d.nameAr),
        slug,
        description: orNull(d.description),
        descriptionRu: orNull(d.descriptionRu),
        descriptionEn: orNull(d.descriptionEn),
        descriptionAr: orNull(d.descriptionAr),
        imageUrl: orNull(d.imageUrl),
        collectionId,
        parentId,
        sortOrder: d.sortOrder,
        isActive: d.isActive,
      },
      select: { id: true, name: true, slug: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "CATEGORY_CREATED",
      entityType: "Category",
      entityId: created.id,
      newValue: created,
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/kategoriler");
    return { status: "success", message: "Kategori olusturuldu." };
  } catch (error) {
    if (isUniqueViolation(error)) {
      // Benzersizlik artik (sayfa, slug) cifti uzerinde.
      return {
        status: "error",
        message: "Bu sayfada aynı adrese sahip bir kategori zaten var.",
      };
    }
    console.error("[create-category] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function updateCategoryAction(
  _prev: CatalogState,
  formData: FormData,
): Promise<CatalogState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) {
    return { status: "error", message: GENERIC_ERROR };
  }

  const parsed = categorySchema.safeParse({
    name: formData.get("name"),
    nameRu: formData.get("nameRu") ?? "",
    nameEn: formData.get("nameEn") ?? "",
    nameAr: formData.get("nameAr") ?? "",
    slug: formData.get("slug") || undefined,
    description: formData.get("description") ?? "",
    descriptionRu: formData.get("descriptionRu") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    descriptionAr: formData.get("descriptionAr") ?? "",
    imageUrl: formData.get("imageUrl") ?? "",
    collectionId: formData.get("collectionId") ?? "",
    parentId: formData.get("parentId") ?? "",
    sortOrder: formData.get("sortOrder") ?? 0,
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
  const nextSlug = d.slug ?? slugify(d.name);

  const reserved = reservedSlugError(nextSlug);
  if (reserved) return { status: "error", message: reserved };

  try {
    // MADDE 5.1 — Eski degeri audit log icin okuyoruz.
    const before = await prisma.category.findUnique({
      where: { id },
      select: {
        name: true,
        slug: true,
        collectionId: true,
        parentId: true,
        sortOrder: true,
        isActive: true,
      },
    });

    if (!before) return { status: "error", message: "Kategori bulunamadi." };

    const parentId = orNull(d.parentId);

    // Kategori kendi alt kategorisi olamaz — sonsuz dongu
    // olusur ve agac render'i kilitlenir.
    if (parentId === id) {
      return { status: "error", message: "Kategori kendi ustu olamaz." };
    }

    // Daha derin dongu kontrolu: secilen ust, bu kategorinin
    // altinda mi? (A → B → A gibi)
    if (parentId) {
      let cursor: string | null = parentId;
      let depth = 0;
      while (cursor && depth < 20) {
        if (cursor === id) {
          return {
            status: "error",
            message: "Bu secim dairesel bir hiyerarsi olusturur.",
          };
        }
        const node: { parentId: string | null } | null =
          await prisma.category.findUnique({
            where: { id: cursor },
            select: { parentId: true },
          });
        cursor = node?.parentId ?? null;
        depth++;
      }
    }

    const collectionId = orNull(d.collectionId);
    if (collectionId && !(await assertCollection(collectionId))) {
      return { status: "error", message: "Sayfa bulunamadi." };
    }

    const updated = await prisma.category.update({
      where: { id },
      data: {
        name: d.name,
        nameRu: orNull(d.nameRu),
        nameEn: orNull(d.nameEn),
        nameAr: orNull(d.nameAr),
        slug: nextSlug,
        description: orNull(d.description),
        descriptionRu: orNull(d.descriptionRu),
        descriptionEn: orNull(d.descriptionEn),
        descriptionAr: orNull(d.descriptionAr),
        imageUrl: orNull(d.imageUrl),
        collectionId,
        parentId,
        sortOrder: d.sortOrder,
        isActive: d.isActive,
      },
      select: {
        name: true,
        slug: true,
        collectionId: true,
        parentId: true,
        sortOrder: true,
        isActive: true,
      },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: id,
      oldValue: before,
      newValue: updated,
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/kategoriler");
    return { status: "success", message: "Kategori guncellendi." };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        status: "error",
        message: "Bu sayfada aynı adrese sahip bir kategori zaten var.",
      };
    }
    console.error("[update-category] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  KOPYALA — dokuman 2
//
//  Benzer kategorileri sifirdan yazmak yerine cogaltmak icin.
//  Kopya PASIF baslar: yonetici adini ve icerigini duzenleyip
//  hazir oldugunda yayina alir. Aktif baslasaydi, adi hala
//  "... (kopya)" olan bir kategori aninda musteriye gorunurdu.
// ============================================================

export async function duplicateCategoryAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { ok: false, message: GENERIC_ERROR };

  try {
    const source = await prisma.category.findFirst({
      where: { id, deletedAt: null },
      select: {
        name: true,
        description: true,
        imageUrl: true,
        collectionId: true,
        parentId: true,
        sortOrder: true,
      },
    });

    if (!source) return { ok: false, message: "Kategori bulunamadı." };

    // id / createdAt / updatedAt KOPYALANMAZ — dokuman 29.
    // Bunlar sistem alanlaridir; yeni kayit kendi degerlerini alir.
    const name = `${source.name} (kopya)`.slice(0, 150);

    // Slug benzersiz olmak ZORUNDA. Kaynagin slug'i zaten
    // kullanimda oldugu icin sonuna kisa bir ek koyuyoruz.
    // Cakisma ihtimaline karsi birkac kez deniyoruz: iki
    // yonetici ayni anda kopyalarsa ikisi de basarili olsun.
    const base = slugify(name);

    for (let attempt = 0; attempt < 5; attempt++) {
      const suffix = attempt === 0 ? "" : `-${attempt + 1}`;
      const slug = `${base}${suffix}`.slice(0, 120);

      try {
        const created = await prisma.category.create({
          data: {
            name,
            slug,
            description: source.description,
            imageUrl: source.imageUrl,
            // Kopya AYNI SAYFADA kalir: baska bir sayfaya
            // tasimak kasitli bir karar olmali, kopyalamanin
            // yan etkisi degil.
            collectionId: source.collectionId,
            parentId: source.parentId,
            sortOrder: source.sortOrder,
            // Kopya PASIF baslar.
            isActive: false,
          },
          select: { id: true, name: true, slug: true },
        });

        await logAuditEvent({
          actorId: admin.user.id,
          action: "CATEGORY_DUPLICATED",
          entityType: "Category",
          entityId: created.id,
          oldValue: { sourceId: id },
          newValue: created,
          ipAddress: ip,
          userAgent,
        });

        revalidatePath("/kategoriler");
        return {
          ok: true,
          message: `"${created.name}" oluşturuldu (pasif). Düzenleyip yayına alabilirsiniz.`,
        };
      } catch (error) {
        if (!isUniqueViolation(error)) throw error;
        // Slug tutmadi — bir sonraki eki dene.
      }
    }

    return {
      ok: false,
      message: "Kopya için uygun bir adres üretilemedi. Adı değiştirip tekrar deneyin.",
    };
  } catch (error) {
    console.error("[duplicate-category] Hata:", error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

// ============================================================
//  SIL — MADDE 6.1 (soft delete)
//
//  Kayit FIZIKSEL OLARAK SILINMEZ. Gecmis siparislerdeki
//  urunler bu kategoriye bagli; kayit gercekten silinirse
//  rapor ve fatura gecmisi bozulur. deletedAt isaretlenir,
//  kategori her yerden kaybolur ama gecmis tutarli kalir.
// ============================================================

export async function deleteCategoryAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { ok: false, message: GENERIC_ERROR };

  try {
    // Icinde urun varsa silmeyi engelle: urunler sahipsiz
    // kalir, musteri tarafinda kategorisiz urun listelenemez.
    const productCount = await prisma.product.count({
      where: { categoryId: id, deletedAt: null },
    });

    if (productCount > 0) {
      return {
        ok: false,
        message: `Bu kategoride ${productCount} ürün var. Önce ürünleri başka kategoriye taşıyın veya silin.`,
      };
    }

    const childCount = await prisma.category.count({
      where: { parentId: id, deletedAt: null },
    });

    if (childCount > 0) {
      return {
        ok: false,
        message: "Bu kategorinin alt kategorileri var. Önce onları silin.",
      };
    }

    await prisma.category.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "CATEGORY_ARCHIVED",
      entityType: "Category",
      entityId: id,
      newValue: { deletedAt: new Date().toISOString() },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/kategoriler");
    revalidatePath("/urunler");
    return { ok: true, message: "Kategori silindi." };
  } catch (error) {
    console.error("[delete-category] Hata:", error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

// ============================================================
//  DURUM DEGISTIR — dokuman 2
//
//  Aktif/pasif dogrudan listeden degistirilebilir. Kategoriyi
//  gecici olarak yayindan kaldirmak icin duzenleme formunu
//  acmak gerekmesin.
// ============================================================

export async function toggleCategoryActiveAction(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { ok: false, message: GENERIC_ERROR };

  try {
    const current = await prisma.category.findFirst({
      where: { id, deletedAt: null },
      select: { isActive: true, name: true },
    });

    if (!current) return { ok: false, message: "Kategori bulunamadı." };

    // Yeni durum client'tan GELMEZ, mevcut durumdan hesaplanir.
    // Client "isActive=true" gonderebilseydi, eski bir sekmeden
    // gelen istek yoneticinin az once yaptigi degisikligi
    // sessizce geri alirdi.
    const next = !current.isActive;

    await prisma.category.update({
      where: { id },
      data: { isActive: next },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "CATEGORY_UPDATED",
      entityType: "Category",
      entityId: id,
      oldValue: { isActive: current.isActive },
      newValue: { isActive: next },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/kategoriler");
    revalidatePath("/urunler");
    return {
      ok: true,
      message: next
        ? `"${current.name}" yayına alındı.`
        : `"${current.name}" yayından kaldırıldı.`,
    };
  } catch (error) {
    console.error("[toggle-category] Hata:", error);
    return { ok: false, message: GENERIC_ERROR };
  }
}

// ============================================================
//  OKUMA — form acilir menuleri icin
// ============================================================

export async function listCategories() {
  await requireAdmin();

  return prisma.category.findMany({
    where: { deletedAt: null },
    select: {
      id: true,
      name: true,
      nameRu: true,
      nameEn: true,
      nameAr: true,
      slug: true,
      // description ve imageUrl duzenleme formunu doldurur.
      // Secilmezlerse form bos acilir ve kaydetmek mevcut
      // degeri SESSIZCE siler — fark edilmesi zor bir kayip.
      description: true,
      descriptionRu: true,
      descriptionEn: true,
      descriptionAr: true,
      imageUrl: true,
      collectionId: true,
      collection: { select: { id: true, name: true, slug: true } },
      parentId: true,
      sortOrder: true,
      isActive: true,
      /*
        where: { deletedAt: null } — silinmis (soft-delete) urunler
        bu sayaca dahil OLMAMALI. Filtresizken "urunu sildim ama
        kategori tarafinda hala 2 urun var yaziyor" sikayetine yol
        aciyordu; urunler sayfasindaki tablo (listCatalogProducts)
        zaten deletedAt: null uyguluyordu, yalnizca bu agac sayaci
        uyumsuzdu.
      */
      _count: { select: { products: { where: { deletedAt: null } } } },
    },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    take: 500,
  });
}
