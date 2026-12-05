import { prisma } from "@telif-eticaret/db";
import {
  LEGAL_DEFAULTS,
  LEGAL_DEFAULT_UPDATED_AT,
  type LegalLocale,
  type LegalSlug,
} from "./index";

// ============================================================
//  YASAL METIN — MUSTERI TARAFI OKUMA
//
//  Oncelik sirasi:
//    1. Panelde istenen dil icin kaydedilmis metin
//    2. Koddaki varsayilan ceviri
//  Panelde bir dilin metni BILEREK BOS kaydedildiyse o dil
//  "cevirisi yok" sayilir ve Turkce metin gosterilir
//  (fallbackToTurkish = true → sayfada "baglayici metin
//  Turkce" notu cikar).
// ============================================================

export type ResolvedLegalDocument = {
  content: string;
  updatedAt: Date;
  /** Istenen dilde metin yoktu, Turkce gosteriliyor. */
  fallbackToTurkish: boolean;
};

async function resolveLocale(
  slug: LegalSlug,
  locale: LegalLocale,
): Promise<{ content: string; updatedAt: Date } | null> {
  const row = await prisma.legalDocument.findUnique({
    where: { slug_locale: { slug, locale } },
    select: { content: true, updatedAt: true },
  });

  if (row) return row.content.trim() ? row : null;
  return { content: LEGAL_DEFAULTS[slug][locale], updatedAt: LEGAL_DEFAULT_UPDATED_AT };
}

export async function getLegalDocument(
  slug: LegalSlug,
  locale: LegalLocale,
): Promise<ResolvedLegalDocument> {
  const own = await resolveLocale(slug, locale);
  if (own) return { ...own, fallbackToTurkish: false };

  const tr = locale === "tr" ? null : await resolveLocale(slug, "tr");
  return {
    content: tr?.content ?? LEGAL_DEFAULTS[slug].tr,
    updatedAt: tr?.updatedAt ?? LEGAL_DEFAULT_UPDATED_AT,
    fallbackToTurkish: locale !== "tr",
  };
}
