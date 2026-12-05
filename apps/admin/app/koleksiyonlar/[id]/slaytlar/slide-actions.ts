"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  isSafeRelativePath,
  requireAdmin,
  imageUrlSchema,
  getClientIp,
  getUserAgent,
  logAuditEvent,
} from "@telif-eticaret/core";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  listSlides(collectionId)
//  createSlideAction(_, fd)   name="collectionId" "title" "tagline"
//                             "description" "imageUrl" "ctaLabel"
//                             "ctaHref" "isActive"
//  updateSlideAction(_, fd)   yukaridakiler + name="id"
//  deleteSlideAction(_, fd)   name="id"
//  reorderSlidesAction(fd)    name="collectionId" "order" (JSON id dizisi)
//
//  MADDE 28 — ctaHref SITE ICI GORELI YOL olmak zorunda.
//  Tam URL kabul edilirse yonetici hesabini ele geciren biri
//  ana sayfa reklamini kimlik avi sitesine yonlendirebilir.
// ============================================================

export type SlideState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors?: Record<string, string[]> }
  | { status: "success"; message: string };

const GENERIC_ERROR = "Islem tamamlanamadi.";
const MAX_SLIDES_PER_COLLECTION = 8;

/**
 * Site ici goreli yol semasi.
 *
 * "/koleksiyon/demo-klasik" GECERLI. "https://..." veya "//..."
 * (protokol-goreli URL) REDDEDILIR.
 */
const relativePathSchema = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) => v === "" || isSafeRelativePath(v),
    "Baglanti '/' ile baslayan site ici bir yol olmali.",
  );

const slideSchema = z.object({
  collectionId: z.string().min(1).max(40),
  title: z.string().trim().min(1, "Baslik gerekli.").max(100),
  tagline: z.string().trim().max(150).optional().or(z.literal("")),
  description: z.string().trim().max(300).optional().or(z.literal("")),
  imageUrl: imageUrlSchema,
  ctaLabel: z.string().trim().max(40).optional().or(z.literal("")),
  ctaHref: relativePathSchema.optional().or(z.literal("")),
  isActive: z.boolean(),
  // Cok dilli metinler — bos birakilabilir (Turkceye duser).
  titleEn: z.string().trim().max(100).optional().or(z.literal("")),
  titleRu: z.string().trim().max(100).optional().or(z.literal("")),
  titleAr: z.string().trim().max(100).optional().or(z.literal("")),
  taglineEn: z.string().trim().max(150).optional().or(z.literal("")),
  taglineRu: z.string().trim().max(150).optional().or(z.literal("")),
  taglineAr: z.string().trim().max(150).optional().or(z.literal("")),
  descriptionEn: z.string().trim().max(300).optional().or(z.literal("")),
  descriptionRu: z.string().trim().max(300).optional().or(z.literal("")),
  descriptionAr: z.string().trim().max(300).optional().or(z.literal("")),
  ctaLabelEn: z.string().trim().max(40).optional().or(z.literal("")),
  ctaLabelRu: z.string().trim().max(40).optional().or(z.literal("")),
  ctaLabelAr: z.string().trim().max(40).optional().or(z.literal("")),
});

function fieldErrorsOf(error: { flatten: () => { fieldErrors: unknown } }) {
  return error.flatten().fieldErrors as Record<string, string[]>;
}

function orNull(v: string | undefined): string | null {
  return v && v.length > 0 ? v : null;
}

// ============================================================
//  OKUMA
// ============================================================

export async function listSlides(collectionId: string) {
  await requireAdmin();

  if (!collectionId || collectionId.length > 40) return [];

  return prisma.collectionSlide.findMany({
    where: { collectionId },
    select: {
      id: true,
      title: true,
      tagline: true,
      description: true,
      imageUrl: true,
      ctaLabel: true,
      ctaHref: true,
      sortOrder: true,
      isActive: true,
      titleEn: true,
      titleRu: true,
      titleAr: true,
      taglineEn: true,
      taglineRu: true,
      taglineAr: true,
      descriptionEn: true,
      descriptionRu: true,
      descriptionAr: true,
      ctaLabelEn: true,
      ctaLabelRu: true,
      ctaLabelAr: true,
    },
    orderBy: { sortOrder: "asc" },
  });
}

// ============================================================
//  OLUSTUR
// ============================================================

export async function createSlideAction(
  _prev: SlideState,
  formData: FormData,
): Promise<SlideState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = slideSchema.safeParse({
    collectionId: formData.get("collectionId"),
    title: formData.get("title"),
    tagline: formData.get("tagline") ?? "",
    description: formData.get("description") ?? "",
    imageUrl: formData.get("imageUrl") ?? "",
    ctaLabel: formData.get("ctaLabel") ?? "",
    ctaHref: formData.get("ctaHref") ?? "",
    isActive: formData.get("isActive") === "on",
    titleEn: formData.get("titleEn") ?? "",
    titleRu: formData.get("titleRu") ?? "",
    titleAr: formData.get("titleAr") ?? "",
    taglineEn: formData.get("taglineEn") ?? "",
    taglineRu: formData.get("taglineRu") ?? "",
    taglineAr: formData.get("taglineAr") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    descriptionRu: formData.get("descriptionRu") ?? "",
    descriptionAr: formData.get("descriptionAr") ?? "",
    ctaLabelEn: formData.get("ctaLabelEn") ?? "",
    ctaLabelRu: formData.get("ctaLabelRu") ?? "",
    ctaLabelAr: formData.get("ctaLabelAr") ?? "",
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
    const collection = await prisma.collection.findFirst({
      where: { id: d.collectionId, deletedAt: null },
      select: { id: true, slug: true },
    });
    if (!collection) return { status: "error", message: "Koleksiyon bulunamadi." };

    // MADDE 16.2 — Ust sinir. Sinirsiz slayt hero'yu
    // kullanilamaz hale getirir ve sayfa yuklemesini yavaslatir.
    const count = await prisma.collectionSlide.count({
      where: { collectionId: d.collectionId },
    });
    if (count >= MAX_SLIDES_PER_COLLECTION) {
      return {
        status: "error",
        message: `Bir koleksiyonda en fazla ${MAX_SLIDES_PER_COLLECTION} slayt olabilir.`,
      };
    }

    const created = await prisma.collectionSlide.create({
      data: {
        collectionId: d.collectionId,
        title: d.title,
        tagline: orNull(d.tagline),
        description: orNull(d.description),
        imageUrl: d.imageUrl!,
        ctaLabel: orNull(d.ctaLabel),
        titleEn: orNull(d.titleEn),
        titleRu: orNull(d.titleRu),
        titleAr: orNull(d.titleAr),
        taglineEn: orNull(d.taglineEn),
        taglineRu: orNull(d.taglineRu),
        taglineAr: orNull(d.taglineAr),
        descriptionEn: orNull(d.descriptionEn),
        descriptionRu: orNull(d.descriptionRu),
        descriptionAr: orNull(d.descriptionAr),
        ctaLabelEn: orNull(d.ctaLabelEn),
        ctaLabelRu: orNull(d.ctaLabelRu),
        ctaLabelAr: orNull(d.ctaLabelAr),
        ctaHref: orNull(d.ctaHref),
        isActive: d.isActive,
        sortOrder: count,
      },
      select: { id: true, title: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "COLLECTION_SLIDE_CREATED",
      entityType: "CollectionSlide",
      entityId: created.id,
      newValue: { collectionId: d.collectionId, title: created.title },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath(`/koleksiyon/${collection.slug}`);
    revalidatePath(`/koleksiyonlar/${d.collectionId}/slaytlar`);
    return { status: "success", message: "Slayt eklendi." };
  } catch (error) {
    console.error("[create-slide] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  GUNCELLE
// ============================================================

export async function updateSlideAction(
  _prev: SlideState,
  formData: FormData,
): Promise<SlideState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  const parsed = slideSchema.safeParse({
    collectionId: formData.get("collectionId"),
    title: formData.get("title"),
    tagline: formData.get("tagline") ?? "",
    description: formData.get("description") ?? "",
    imageUrl: formData.get("imageUrl") ?? "",
    ctaLabel: formData.get("ctaLabel") ?? "",
    ctaHref: formData.get("ctaHref") ?? "",
    isActive: formData.get("isActive") === "on",
    titleEn: formData.get("titleEn") ?? "",
    titleRu: formData.get("titleRu") ?? "",
    titleAr: formData.get("titleAr") ?? "",
    taglineEn: formData.get("taglineEn") ?? "",
    taglineRu: formData.get("taglineRu") ?? "",
    taglineAr: formData.get("taglineAr") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    descriptionRu: formData.get("descriptionRu") ?? "",
    descriptionAr: formData.get("descriptionAr") ?? "",
    ctaLabelEn: formData.get("ctaLabelEn") ?? "",
    ctaLabelRu: formData.get("ctaLabelRu") ?? "",
    ctaLabelAr: formData.get("ctaLabelAr") ?? "",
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
    const before = await prisma.collectionSlide.findUnique({
      where: { id },
      select: { title: true, collection: { select: { id: true, slug: true } } },
    });
    if (!before) return { status: "error", message: "Slayt bulunamadi." };

    // Baska bir koleksiyona tasima YOK — bu formda oyle bir
    // alan sunulmuyor; ama client kurcalayip farkli bir
    // collectionId gonderse bile burada dogrulanan koleksiyon
    // slaytin ZATEN AIT OLDUGU ile ayni olmali.
    if (d.collectionId !== before.collection.id) {
      return { status: "error", message: GENERIC_ERROR };
    }

    await prisma.collectionSlide.update({
      where: { id },
      data: {
        title: d.title,
        tagline: orNull(d.tagline),
        description: orNull(d.description),
        imageUrl: d.imageUrl,
        ctaLabel: orNull(d.ctaLabel),
        titleEn: orNull(d.titleEn),
        titleRu: orNull(d.titleRu),
        titleAr: orNull(d.titleAr),
        taglineEn: orNull(d.taglineEn),
        taglineRu: orNull(d.taglineRu),
        taglineAr: orNull(d.taglineAr),
        descriptionEn: orNull(d.descriptionEn),
        descriptionRu: orNull(d.descriptionRu),
        descriptionAr: orNull(d.descriptionAr),
        ctaLabelEn: orNull(d.ctaLabelEn),
        ctaLabelRu: orNull(d.ctaLabelRu),
        ctaLabelAr: orNull(d.ctaLabelAr),
        ctaHref: orNull(d.ctaHref),
        isActive: d.isActive,
      },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "COLLECTION_SLIDE_UPDATED",
      entityType: "CollectionSlide",
      entityId: id,
      oldValue: { title: before.title },
      newValue: { title: d.title },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath(`/koleksiyon/${before.collection.slug}`);
    revalidatePath(`/koleksiyonlar/${before.collection.id}/slaytlar`);
    return { status: "success", message: "Slayt guncellendi." };
  } catch (error) {
    console.error("[update-slide] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  SIL
// ============================================================

export async function deleteSlideAction(
  _prev: SlideState,
  formData: FormData,
): Promise<SlideState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  try {
    const slide = await prisma.collectionSlide.findUnique({
      where: { id },
      select: { title: true, collection: { select: { id: true, slug: true } } },
    });
    if (!slide) return { status: "error", message: "Slayt bulunamadi." };

    // Slayt kalici olarak silinir — siparis veya finansal
    // kayitla iliskisi yok, soft delete gerektirmiyor.
    await prisma.collectionSlide.delete({ where: { id } });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "COLLECTION_SLIDE_DELETED",
      entityType: "CollectionSlide",
      entityId: id,
      oldValue: { title: slide.title },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath(`/koleksiyon/${slide.collection.slug}`);
    revalidatePath(`/koleksiyonlar/${slide.collection.id}/slaytlar`);
    return { status: "success", message: "Slayt silindi." };
  } catch (error) {
    console.error("[delete-slide] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  SIRALAMA
// ============================================================

const reorderSchema = z.object({
  collectionId: z.string().min(1).max(40),
  order: z.array(z.string().min(1).max(40)).max(MAX_SLIDES_PER_COLLECTION),
});

/**
 * Slayt siralamasini gunceller.
 *
 * Surukle-birak sonrasi tum listenin YENI sirasi gonderilir.
 * Tek tek "yukari/asagi" yerine boyle secilmesinin sebebi:
 * kullanici bir slayti dogrudan istedigi yere tasiyabilsin.
 */
export async function reorderSlidesAction(
  formData: FormData,
): Promise<SlideState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  let order: unknown;
  try {
    order = JSON.parse(String(formData.get("order") ?? "[]"));
  } catch {
    return { status: "error", message: GENERIC_ERROR };
  }

  const parsed = reorderSchema.safeParse({
    collectionId: formData.get("collectionId"),
    order,
  });

  if (!parsed.success) return { status: "error", message: GENERIC_ERROR };

  const { collectionId, order: ids } = parsed.data;

  try {
    // Gonderilen ID'lerin GERCEKTEN bu koleksiyona ait oldugu
    // dogrulanir. Aksi halde bir kullanici baska koleksiyonun
    // slaytini manipule edebilirdi.
    const owned = await prisma.collectionSlide.findMany({
      where: { collectionId, id: { in: ids } },
      select: { id: true },
    });

    if (owned.length !== ids.length) {
      return { status: "error", message: GENERIC_ERROR };
    }

    await prisma.$transaction(
      ids.map((id, index) =>
        prisma.collectionSlide.update({
          where: { id },
          data: { sortOrder: index },
        }),
      ),
    );

    const collection = await prisma.collection.findUnique({
      where: { id: collectionId },
      select: { slug: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "COLLECTION_SLIDES_REORDERED",
      entityType: "Collection",
      entityId: collectionId,
      newValue: { order: ids },
      ipAddress: ip,
      userAgent,
    });

    if (collection) revalidatePath(`/koleksiyon/${collection.slug}`);
    revalidatePath(`/koleksiyonlar/${collectionId}/slaytlar`);
    return { status: "success", message: "Sıralama güncellendi." };
  } catch (error) {
    console.error("[reorder-slides] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}