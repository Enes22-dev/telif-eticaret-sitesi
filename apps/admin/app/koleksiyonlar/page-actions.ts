"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  isSafeRelativePath,
  requireAdmin,
  slugify,
  getClientIp,
  getUserAgent,
  logAuditEvent,
} from "@telif-eticaret/core";

// ============================================================
//  SAYFA (KOLEKSIYON) OLUSTURMA
//
//  Musteriye "koleksiyon" degil "sayfa" olarak sunuluyor:
//  ana sayfadaki her kart bir sayfayi temsil ediyor ve
//  musteri bunlari boyle dusunuyor. Teknik terim yerine
//  kullanicinin kendi diliyle konusmak karisikligi onluyor.
//
//  Veritabani tarafinda hala Collection modeli — sema
//  degistirilmedi, yalnizca arayuz dili degisti.
// ============================================================

export type PageFormState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[]>;
    }
  | { status: "success"; message: string };

const GENERIC_ERROR = "İşlem tamamlanamadı.";

/** Ana sayfada en fazla kac kart gosterilebilir. */
const MAX_HOME_CARDS = 12;

const pageSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Sayfa adı gerekli.")
    .max(60, "Sayfa adı çok uzun."),

  slug: z
    .string()
    .trim()
    .max(60)
    .optional()
    .or(z.literal("")),

  description: z
    .string()
    .trim()
    .max(150, "Açıklama en fazla 150 karakter olabilir.")
    .optional()
    .or(z.literal("")),

  /*
    MADDE (Enes talebi): kart gorselleri .webp olmali.
    Site genelinde WebP standardi benimsendi; PNG/JPG
    kabul edilirse sayfa yukleme hizi kazanci kaybolur.
  */
  cardImageUrl: z
    .string()
    .trim()
    .min(1, "Kart görseli gerekli.")
    .max(300)
    .refine(
      (v) => isSafeRelativePath(v),
      "Görsel adresi '/' ile başlayan site içi bir yol olmalı.",
    )
    .refine(
      (v) => v.toLowerCase().endsWith(".webp"),
      "Yalnızca .webp uzantılı görseller kabul edilir.",
    ),

  /*
    MADDE 28 — Ozel hedef yalnizca site ici goreli yol
    olabilir. Tam URL kabul edilirse yonetici hesabini ele
    geciren biri ana sayfa kartini kimlik avi sitesine
    yonlendirebilir.
  */
  customHref: z
    .string()
    .trim()
    .max(200)
    .refine(
      (v) => v === "" || isSafeRelativePath(v),
      "Bağlantı '/' ile başlayan site içi bir yol olmalı.",
    )
    .optional()
    .or(z.literal("")),

  homeOrder: z.coerce.number().int().min(0).max(99).default(0),
  showOnHome: z.boolean(),
  isActive: z.boolean(),
});

function fieldErrorsOf(error: { flatten: () => { fieldErrors: unknown } }) {
  return error.flatten().fieldErrors as Record<string, string[]>;
}

function orNull(v: string | undefined): string | null {
  return v && v.length > 0 ? v : null;
}

export async function createPageAction(
  _prev: PageFormState,
  formData: FormData,
): Promise<PageFormState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = pageSchema.safeParse({
    name: formData.get("name"),
    slug: formData.get("slug") ?? "",
    description: formData.get("description") ?? "",
    cardImageUrl: formData.get("cardImageUrl") ?? "",
    customHref: formData.get("customHref") ?? "",
    homeOrder: formData.get("homeOrder") ?? 0,
    showOnHome: formData.get("showOnHome") === "on",
    isActive: formData.get("isActive") !== "off",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formu kontrol edin.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const d = parsed.data;
  const slug = d.slug && d.slug.length > 0 ? slugify(d.slug) : slugify(d.name);

  try {
    // MADDE 16.2 — Ust sinir. Sinirsiz kart ana sayfayi
    // kullanilamaz hale getirir ve mobilde kaydirma
    // cilesine donusur.
    if (d.showOnHome) {
      const homeCount = await prisma.collection.count({
        where: { showOnHome: true, deletedAt: null },
      });

      if (homeCount >= MAX_HOME_CARDS) {
        return {
          status: "error",
          message: `Ana sayfada en fazla ${MAX_HOME_CARDS} kart gösterilebilir. Önce bir kartı gizleyin.`,
        };
      }
    }

    const created = await prisma.collection.create({
      data: {
        name: d.name,
        slug,
        description: orNull(d.description),
        cardImageUrl: d.cardImageUrl,
        customHref: orNull(d.customHref),
        homeOrder: d.homeOrder,
        showOnHome: d.showOnHome,
        isActive: d.isActive,
      },
      select: { id: true, name: true, slug: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "COLLECTION_CREATED",
      entityType: "Collection",
      entityId: created.id,
      newValue: {
        name: created.name,
        slug: created.slug,
        showOnHome: d.showOnHome,
      },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/koleksiyonlar");
    revalidatePath("/"); // musteri ana sayfasi
    return { status: "success", message: "Sayfa oluşturuldu." };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return {
        status: "error",
        message: "Bu adres (slug) zaten kullanılıyor. Farklı bir ad deneyin.",
      };
    }

    console.error("[create-page] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}