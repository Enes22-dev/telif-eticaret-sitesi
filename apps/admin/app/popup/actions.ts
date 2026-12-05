"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  isSafeRelativePath,
  requireAdmin,
  isOwnMediaUrl,
  getClientIp,
  getUserAgent,
  logAuditEvent,
} from "@telif-eticaret/core";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  listPopups()
//  createPopupAction(_, fd)   name="title" "description" "mediaUrl"
//                             "mediaType" "linkUrl" "buttonLabel"
//                             "buttonUrl" "delaySeconds"
//                             "autoCloseSeconds" "isActive"
//                             "startsAt" "endsAt"
//  updatePopupAction(_, fd)  yukaridakiler + name="id"
//  togglePopupAction(_, fd)  name="id"  (ac/kapat)
//  deletePopupAction(_, fd)  name="id"
//
//  MADDE 28 — Tum BAGLANTILAR (linkUrl, buttonUrl) SITE ICI
//  goreli yol olmak zorunda. Yonetici hesabini ele geciren
//  biri ana sayfada acilan bir pencereyi kimlik avi sitesine
//  yonlendiremesin.
//
//  mediaUrl ise medya kutuphanesinden (isOwnMediaUrl) gelir —
//  gorsellerle AYNI SSRF korumasi (MADDE 1.9).
// ============================================================

export type PopupState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors?: Record<string, string[]> }
  | { status: "success"; message: string };

const GENERIC_ERROR = "İşlem tamamlanamadı.";

/** Site ici goreli yol dogrulamasi — MADDE 28. */
const internalPath = z
  .string()
  .trim()
  .max(300)
  .refine(
    (v) => v === "" || isSafeRelativePath(v),
    "Bağlantı '/' ile başlayan site içi bir yol olmalı.",
  );

/**
 * Dile ozel medya adresi — mediaUrl (Turkce) ile AYNI kurallar,
 * ama BOS BIRAKILABILIR: doldurulmazsa storefront Turkce
 * gorsele doner. "Medya adresi ZORUNLU" hatasi burada YOK,
 * boş string zaten .or(z.literal("")) ile kabul ediliyor.
 */
const mediaUrlTranslationSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    isOwnMediaUrl,
    "Medya adresi kendi medya kütüphanemizden olmalı. Medya sayfasından URL kopyalayın.",
  )
  .optional()
  .or(z.literal(""));

const popupSchema = z
  .object({
    title: z.string().trim().min(1, "Başlık gerekli.").max(100),
    // Cok dilli baslik/aciklama/buton metni — bkz. schema.prisma
    // Popup modelindeki ayni yorum. Hepsi opsiyonel.
    titleRu: z.string().trim().max(100).optional().or(z.literal("")),
    titleEn: z.string().trim().max(100).optional().or(z.literal("")),
    titleAr: z.string().trim().max(100).optional().or(z.literal("")),
    description: z.string().trim().max(300).optional().or(z.literal("")),
    descriptionRu: z.string().trim().max(300).optional().or(z.literal("")),
    descriptionEn: z.string().trim().max(300).optional().or(z.literal("")),
    descriptionAr: z.string().trim().max(300).optional().or(z.literal("")),

    mediaUrl: z
      .string()
      .trim()
      .min(1, "Görsel veya video gerekli.")
      .max(500)
      .refine(
        isOwnMediaUrl,
        "Medya adresi kendi medya kütüphanemizden olmalı. Medya sayfasından URL kopyalayın.",
      ),
    mediaType: z.enum(["IMAGE", "VIDEO"]),
    // Dile ozel medya — bos ise Turkce mediaUrl'e donulur.
    mediaUrlRu: mediaUrlTranslationSchema,
    mediaUrlEn: mediaUrlTranslationSchema,
    mediaUrlAr: mediaUrlTranslationSchema,

    linkUrl: internalPath.optional().or(z.literal("")),
    buttonLabel: z.string().trim().max(40).optional().or(z.literal("")),
    buttonLabelRu: z.string().trim().max(40).optional().or(z.literal("")),
    buttonLabelEn: z.string().trim().max(40).optional().or(z.literal("")),
    buttonLabelAr: z.string().trim().max(40).optional().or(z.literal("")),
    buttonUrl: internalPath.optional().or(z.literal("")),

    // MADDE 16.2 — Makul sinirlar. 60 saniye bekleyen bir
    // popup zaten hic gorulmez; 0 saniye ise sayfa acilmadan
    // ekrani kaplar.
    delaySeconds: z.coerce.number().int().min(0).max(60).default(3),
    autoCloseSeconds: z.coerce.number().int().min(0).max(120).default(0),

    isActive: z.boolean(),
    startsAt: z.string().trim().optional().or(z.literal("")),
    endsAt: z.string().trim().optional().or(z.literal("")),
  })
  .refine((d) => Boolean(d.buttonLabel) === Boolean(d.buttonUrl), {
    message: "Buton metni ve buton bağlantısı birlikte doldurulmalı.",
    path: ["buttonUrl"],
  });

function fieldErrorsOf(error: { flatten: () => { fieldErrors: unknown } }) {
  return error.flatten().fieldErrors as Record<string, string[]>;
}

function orNull(v: string | undefined): string | null {
  return v && v.length > 0 ? v : null;
}

function toDate(v: string | undefined): Date | null {
  if (!v || v.length === 0) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function parseForm(formData: FormData) {
  return popupSchema.safeParse({
    title: formData.get("title"),
    titleRu: formData.get("titleRu") ?? "",
    titleEn: formData.get("titleEn") ?? "",
    titleAr: formData.get("titleAr") ?? "",
    description: formData.get("description") ?? "",
    descriptionRu: formData.get("descriptionRu") ?? "",
    descriptionEn: formData.get("descriptionEn") ?? "",
    descriptionAr: formData.get("descriptionAr") ?? "",
    mediaUrl: formData.get("mediaUrl") ?? "",
    mediaType: formData.get("mediaType") ?? "IMAGE",
    mediaUrlRu: formData.get("mediaUrlRu") ?? "",
    mediaUrlEn: formData.get("mediaUrlEn") ?? "",
    mediaUrlAr: formData.get("mediaUrlAr") ?? "",
    linkUrl: formData.get("linkUrl") ?? "",
    buttonLabel: formData.get("buttonLabel") ?? "",
    buttonLabelRu: formData.get("buttonLabelRu") ?? "",
    buttonLabelEn: formData.get("buttonLabelEn") ?? "",
    buttonLabelAr: formData.get("buttonLabelAr") ?? "",
    buttonUrl: formData.get("buttonUrl") ?? "",
    delaySeconds: formData.get("delaySeconds") ?? 3,
    autoCloseSeconds: formData.get("autoCloseSeconds") ?? 0,
    isActive: formData.get("isActive") === "on",
    startsAt: formData.get("startsAt") ?? "",
    endsAt: formData.get("endsAt") ?? "",
  });
}

/** Ana sayfa cookie okudugu icin her istekte dinamik render edilir; yine de tazelik icin cagrilir. */
function revalidateHomepage() {
  revalidatePath("/popup");
  revalidatePath("/", "layout");
}

// ------------------------------------------------------------
//  OKUMA
// ------------------------------------------------------------

export async function listPopups() {
  await requireAdmin();

  return prisma.popup.findMany({
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      title: true,
      titleRu: true,
      titleEn: true,
      titleAr: true,
      description: true,
      descriptionRu: true,
      descriptionEn: true,
      descriptionAr: true,
      mediaUrl: true,
      mediaType: true,
      mediaUrlRu: true,
      mediaUrlEn: true,
      mediaUrlAr: true,
      linkUrl: true,
      buttonLabel: true,
      buttonLabelRu: true,
      buttonLabelEn: true,
      buttonLabelAr: true,
      buttonUrl: true,
      delaySeconds: true,
      autoCloseSeconds: true,
      isActive: true,
      startsAt: true,
      endsAt: true,
      updatedAt: true,
    },
  });
}

// ------------------------------------------------------------
//  OLUSTUR
// ------------------------------------------------------------

export async function createPopupAction(
  _prev: PopupState,
  formData: FormData,
): Promise<PopupState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = parseForm(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formu kontrol edin.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const d = parsed.data;

  try {
    const created = await prisma.popup.create({
      data: {
        title: d.title,
        titleRu: orNull(d.titleRu),
        titleEn: orNull(d.titleEn),
        titleAr: orNull(d.titleAr),
        description: orNull(d.description),
        descriptionRu: orNull(d.descriptionRu),
        descriptionEn: orNull(d.descriptionEn),
        descriptionAr: orNull(d.descriptionAr),
        mediaUrl: d.mediaUrl,
        mediaType: d.mediaType,
        mediaUrlRu: orNull(d.mediaUrlRu),
        mediaUrlEn: orNull(d.mediaUrlEn),
        mediaUrlAr: orNull(d.mediaUrlAr),
        linkUrl: orNull(d.linkUrl),
        buttonLabel: orNull(d.buttonLabel),
        buttonLabelRu: orNull(d.buttonLabelRu),
        buttonLabelEn: orNull(d.buttonLabelEn),
        buttonLabelAr: orNull(d.buttonLabelAr),
        buttonUrl: orNull(d.buttonUrl),
        delaySeconds: d.delaySeconds,
        autoCloseSeconds: d.autoCloseSeconds,
        isActive: d.isActive,
        startsAt: toDate(d.startsAt),
        endsAt: toDate(d.endsAt),
      },
      select: { id: true, title: true },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "POPUP_CREATED",
      entityType: "Popup",
      entityId: created.id,
      newValue: { title: created.title, isActive: d.isActive },
      ipAddress: ip,
      userAgent,
    });

    revalidateHomepage();
    return { status: "success", message: "Pencere oluşturuldu." };
  } catch (error) {
    console.error("[create-popup] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ------------------------------------------------------------
//  GUNCELLE
// ------------------------------------------------------------

export async function updatePopupAction(
  _prev: PopupState,
  formData: FormData,
): Promise<PopupState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  const parsed = parseForm(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formu kontrol edin.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const d = parsed.data;

  try {
    const before = await prisma.popup.findUnique({
      where: { id },
      select: { title: true, isActive: true },
    });

    if (!before) return { status: "error", message: "Pencere bulunamadı." };

    await prisma.popup.update({
      where: { id },
      data: {
        title: d.title,
        titleRu: orNull(d.titleRu),
        titleEn: orNull(d.titleEn),
        titleAr: orNull(d.titleAr),
        description: orNull(d.description),
        descriptionRu: orNull(d.descriptionRu),
        descriptionEn: orNull(d.descriptionEn),
        descriptionAr: orNull(d.descriptionAr),
        mediaUrl: d.mediaUrl,
        mediaType: d.mediaType,
        mediaUrlRu: orNull(d.mediaUrlRu),
        mediaUrlEn: orNull(d.mediaUrlEn),
        mediaUrlAr: orNull(d.mediaUrlAr),
        linkUrl: orNull(d.linkUrl),
        buttonLabel: orNull(d.buttonLabel),
        buttonLabelRu: orNull(d.buttonLabelRu),
        buttonLabelEn: orNull(d.buttonLabelEn),
        buttonLabelAr: orNull(d.buttonLabelAr),
        buttonUrl: orNull(d.buttonUrl),
        delaySeconds: d.delaySeconds,
        autoCloseSeconds: d.autoCloseSeconds,
        isActive: d.isActive,
        startsAt: toDate(d.startsAt),
        endsAt: toDate(d.endsAt),
      },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "POPUP_UPDATED",
      entityType: "Popup",
      entityId: id,
      oldValue: before,
      newValue: { title: d.title, isActive: d.isActive },
      ipAddress: ip,
      userAgent,
    });

    revalidateHomepage();
    return { status: "success", message: "Pencere güncellendi." };
  } catch (error) {
    console.error("[update-popup] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ------------------------------------------------------------
//  AC / KAPAT
// ------------------------------------------------------------

export async function togglePopupAction(
  _prev: PopupState,
  formData: FormData,
): Promise<PopupState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  try {
    const current = await prisma.popup.findUnique({
      where: { id },
      select: { isActive: true, title: true },
    });

    if (!current) return { status: "error", message: "Pencere bulunamadı." };

    await prisma.popup.update({
      where: { id },
      data: { isActive: !current.isActive },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "POPUP_TOGGLED",
      entityType: "Popup",
      entityId: id,
      oldValue: { isActive: current.isActive },
      newValue: { isActive: !current.isActive },
      ipAddress: ip,
      userAgent,
    });

    revalidateHomepage();
    return {
      status: "success",
      message: current.isActive ? "Pencere kapatıldı." : "Pencere açıldı.",
    };
  } catch (error) {
    console.error("[toggle-popup] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ------------------------------------------------------------
//  SIL
// ------------------------------------------------------------

export async function deletePopupAction(
  _prev: PopupState,
  formData: FormData,
): Promise<PopupState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  try {
    const popup = await prisma.popup.findUnique({
      where: { id },
      select: { title: true },
    });

    if (!popup) return { status: "error", message: "Pencere bulunamadı." };

    // Popup kaydinin siparis veya finansal veriyle iliskisi
    // yok — kalici silme guvenli.
    await prisma.popup.delete({ where: { id } });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "POPUP_DELETED",
      entityType: "Popup",
      entityId: id,
      oldValue: { title: popup.title },
      ipAddress: ip,
      userAgent,
    });

    revalidateHomepage();
    return { status: "success", message: "Pencere silindi." };
  } catch (error) {
    console.error("[delete-popup] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}
