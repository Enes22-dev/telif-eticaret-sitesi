// ============================================================
//  YASAL METINLER — KAYIT
//
//  Panelden duzenlenebilen yasal belgeler ve metin icinde
//  kullanilabilen yer tutucular. Bu dosya PRISMA IMPORT
//  ETMEZ: panelin istemci tarafindaki onizleme de kullanir
//  (@telif-eticaret/core/legal).
// ============================================================

export const LEGAL_SLUGS = [
  "kvkk",
  "gizlilik",
  "mesafeli-satis-sozlesmesi",
  "cerez-politikasi",
] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

export const LEGAL_LOCALES = ["tr", "en", "ru", "ar"] as const;
export type LegalLocale = (typeof LEGAL_LOCALES)[number];

export function isLegalSlug(value: string): value is LegalSlug {
  return (LEGAL_SLUGS as readonly string[]).includes(value);
}

export function isLegalLocale(value: string): value is LegalLocale {
  return (LEGAL_LOCALES as readonly string[]).includes(value);
}

/** Panelde gosterilen Turkce adlar. */
export const LEGAL_DOCUMENT_LABELS: Record<LegalSlug, string> = {
  kvkk: "KVKK Aydınlatma Metni",
  gizlilik: "Gizlilik Politikası",
  "mesafeli-satis-sozlesmesi": "Mesafeli Satış Sözleşmesi",
  "cerez-politikasi": "Çerez Politikası",
};

export const LEGAL_LOCALE_LABELS: Record<LegalLocale, string> = {
  tr: "Türkçe",
  en: "İngilizce",
  ru: "Rusça",
  ar: "Arapça",
};

/** Varsayilan metinlerin (koddaki) yururluk tarihi. */
export const LEGAL_DEFAULT_UPDATED_AT = new Date("2026-08-01T00:00:00Z");

/**
 * Metin icinde {{AD}} bicimiyle yazilan yer tutucular ve
 * degerlerini aldiklari site ayari. Deger BOS ise yer
 * tutucuyu iceren paragraf / liste maddesi TAMAMEN atlanir
 * (yarim cumle gostermek yerine hic gostermemek).
 */
export const LEGAL_PLACEHOLDERS = {
  SIRKET_UNVANI: "COMPANY_TITLE",
  SIRKET_ADRESI: "COMPANY_ADDRESS",
  SIRKET_EPOSTA: "COMPANY_EMAIL",
  SIRKET_TELEFON: "COMPANY_PHONE",
  KARGO_UCRETI: "SHIPPING_FEE",
  UCRETSIZ_KARGO_ESIGI: "FREE_SHIPPING_THRESHOLD",
  TESLIMAT_SURESI: "SHIPPING_DURATION",
} as const;
export type LegalPlaceholder = keyof typeof LEGAL_PLACEHOLDERS;

export const LEGAL_PLACEHOLDER_HELP: Record<LegalPlaceholder, string> = {
  SIRKET_UNVANI: "Şirket unvanı (Ayarlar)",
  SIRKET_ADRESI: "Şirket adresi (Ayarlar)",
  SIRKET_EPOSTA: "Şirket e-postası (Ayarlar)",
  SIRKET_TELEFON: "Şirket telefonu (Ayarlar)",
  KARGO_UCRETI: "Kargo ücreti, yalnızca sayı (Ayarlar)",
  UCRETSIZ_KARGO_ESIGI: "Ücretsiz kargo eşiği, yalnızca sayı (Ayarlar)",
  TESLIMAT_SURESI: "Teslimat süresi metni (Ayarlar)",
};

/**
 * Tek basina bir satirda yazildiginda yerine etkilesimli bir
 * oge konan yer tutucular. Yalnizca ilgili sayfada anlamlidir.
 */
export const LEGAL_WIDGETS = ["CEREZ_TERCIH_BUTONU"] as const;
export type LegalWidget = (typeof LEGAL_WIDGETS)[number];

/** Site ayarlarindan yer tutucu degerlerini uretir. */
export function legalPlaceholderValues(
  settings: Record<string, string | undefined>,
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const [name, key] of Object.entries(LEGAL_PLACEHOLDERS)) {
    values[name] = (settings[key] ?? "").trim();
  }
  return values;
}
