"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import {
  requireAdmin,
  getClientIp,
  getUserAgent,
  logAuditEvent,
  isLegalLocale,
  isLegalSlug,
  LEGAL_DEFAULTS,
  LEGAL_DEFAULT_UPDATED_AT,
  LEGAL_LOCALES,
  LEGAL_SLUGS,
  type LegalLocale,
  type LegalSlug,
} from "@telif-eticaret/core";

// ============================================================
//  YASAL METINLER — YONETIM
//
//  saveLegalDocumentAction(_, fd)   name="slug" "locale" "content"
//  resetLegalDocumentAction(_, fd)  name="slug" "locale"
//
//  Her (belge, dil) cifti tek satir. Satir SILINIRSE
//  storefront koddaki varsayilan metne doner. Bir cevirinin
//  BILEREK BOS kaydedilmesi "bu dilde metin yok" demektir:
//  musteriye Turkce metin + "yalnizca Turkce" notu gosterilir.
//  Turkce metin bos birakilamaz.
//
//  Icerik HTML DEGIL, kisitli Markdown — storefront guvenli
//  ayristirici ile ogeye cevirir (packages/core/src/legal).
// ============================================================

export type LegalState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

/** Uzun bir sozlesme ~20 bin karakter; genis bir tavan. */
const MAX_CONTENT = 100_000;

export type LegalDocumentStatus = {
  slug: LegalSlug;
  locale: LegalLocale;
  /** Panelde kaydedilmis metin; null = varsayilan kullaniliyor. */
  content: string | null;
  updatedAt: Date;
  isCustom: boolean;
};

export async function listLegalDocuments(): Promise<LegalDocumentStatus[]> {
  await requireAdmin();

  const rows = await prisma.legalDocument.findMany({
    select: { slug: true, locale: true, content: true, updatedAt: true },
  });

  const out: LegalDocumentStatus[] = [];
  for (const slug of LEGAL_SLUGS) {
    for (const locale of LEGAL_LOCALES) {
      const row = rows.find((r) => r.slug === slug && r.locale === locale);
      out.push({
        slug,
        locale,
        content: row ? row.content : null,
        updatedAt: row?.updatedAt ?? LEGAL_DEFAULT_UPDATED_AT,
        isCustom: Boolean(row),
      });
    }
  }
  return out;
}

function parseKey(formData: FormData): { slug: LegalSlug; locale: LegalLocale } | null {
  const slug = String(formData.get("slug") ?? "");
  const locale = String(formData.get("locale") ?? "");
  if (!isLegalSlug(slug) || !isLegalLocale(locale)) return null;
  return { slug, locale };
}

function revalidate(slug: LegalSlug) {
  revalidatePath("/yasal-metinler");
  revalidatePath(`/yasal-metinler/${slug}`);
}

export async function saveLegalDocumentAction(
  _prev: LegalState,
  formData: FormData,
): Promise<LegalState> {
  const admin = await requireAdmin();

  const key = parseKey(formData);
  if (!key) return { status: "error", message: "Geçersiz belge." };

  const content = String(formData.get("content") ?? "")
    .replace(/\r\n?/g, "\n")
    .trim();

  if (content.length > MAX_CONTENT) {
    return { status: "error", message: "Metin çok uzun." };
  }
  if (key.locale === "tr" && !content) {
    return { status: "error", message: "Türkçe metin boş bırakılamaz." };
  }

  try {
    const previous = await prisma.legalDocument.findUnique({
      where: { slug_locale: key },
      select: { content: true },
    });

    await prisma.legalDocument.upsert({
      where: { slug_locale: key },
      create: { ...key, content, updatedById: admin.user.id },
      update: { content, updatedById: admin.user.id },
    });

    // Metnin tamami denetim kaydina yazilmaz (satir sismesin);
    // uzunluk ve ilk karakterler yeterli iz birakir.
    await logAuditEvent({
      actorId: admin.user.id,
      action: "LEGAL_DOCUMENT_UPDATED",
      entityType: "LegalDocument",
      entityId: `${key.slug}:${key.locale}`,
      oldValue: previous
        ? { length: previous.content.length, head: previous.content.slice(0, 200) }
        : { source: "default" },
      newValue: { length: content.length, head: content.slice(0, 200) },
      ipAddress: await getClientIp(),
      userAgent: await getUserAgent(),
    });

    revalidate(key.slug);
    return {
      status: "success",
      message: content
        ? "Metin kaydedildi. Sitede en geç bir dakika içinde görünür."
        : "Çeviri boş kaydedildi — bu dilde Türkçe metin gösterilecek.",
    };
  } catch (error) {
    console.error("[legal-save] Hata:", error);
    return { status: "error", message: "İşlem tamamlanamadı." };
  }
}

export async function resetLegalDocumentAction(
  _prev: LegalState,
  formData: FormData,
): Promise<LegalState> {
  const admin = await requireAdmin();

  const key = parseKey(formData);
  if (!key) return { status: "error", message: "Geçersiz belge." };

  try {
    const deleted = await prisma.legalDocument.deleteMany({ where: key });

    if (deleted.count > 0) {
      await logAuditEvent({
        actorId: admin.user.id,
        action: "LEGAL_DOCUMENT_RESET",
        entityType: "LegalDocument",
        entityId: `${key.slug}:${key.locale}`,
        newValue: { source: "default", length: LEGAL_DEFAULTS[key.slug][key.locale].length },
        ipAddress: await getClientIp(),
        userAgent: await getUserAgent(),
      });
    }

    revalidate(key.slug);
    return { status: "success", message: "Varsayılan metne dönüldü." };
  } catch (error) {
    console.error("[legal-reset] Hata:", error);
    return { status: "error", message: "İşlem tamamlanamadı." };
  }
}
