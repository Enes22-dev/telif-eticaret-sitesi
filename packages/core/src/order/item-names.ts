import { isCoreLocale, localizeVariantName, type CoreLocale } from "../i18n/localize";

// ============================================================
//  SIPARIS KALEMI ADLARI — MUSTERININ DILINDE
//
//  OrderItem.productName / variantName siparis anindaki TURKCE
//  anlik goruntudur (fatura, panel, yasal kayit) ve DEGISMEZ.
//  Musteriye gosterirken urunun GUNCEL cevirisi varsa o
//  kullanilir; yoksa anlik goruntu. Turkcede her zaman anlik
//  goruntu gosterilir — urun sonradan yeniden adlandirilsa da
//  musterinin gordugu ad degismez.
// ============================================================

const SUFFIX = { en: "En", ru: "Ru", ar: "Ar" } as const;

/** Prisma select parcasi: OrderItem.items icine eklenir. */
export const ORDER_ITEM_TRANSLATION_SELECT = {
  variant: {
    select: {
      nameEn: true,
      nameRu: true,
      nameAr: true,
      product: { select: { nameEn: true, nameRu: true, nameAr: true } },
    },
  },
} as const;

type Translations = { nameEn: string | null; nameRu: string | null; nameAr: string | null };

type ItemWithTranslations = {
  productName: string;
  variantName: string;
  variant: (Translations & { product: Translations }) | null;
};

function pick(t: Translations | null | undefined, locale: CoreLocale): string | null {
  if (!t || locale === "tr") return null;
  const value = t[`name${SUFFIX[locale]}` as keyof Translations];
  return value && value.trim() ? value : null;
}

export function localizeOrderItemNames<T extends ItemWithTranslations>(
  item: T,
  locale: string,
): Omit<T, "variant"> & { productName: string; variantName: string } {
  const lang: CoreLocale = isCoreLocale(locale) ? locale : "tr";
  const { variant, ...rest } = item;
  return {
    ...rest,
    productName: pick(variant?.product, lang) ?? item.productName,
    // Cevirisi yoksa anlik goruntu; "Standart" gibi sabit ad cevrilir.
    variantName: pick(variant, lang) ?? localizeVariantName({ name: item.variantName }, lang),
  };
}
