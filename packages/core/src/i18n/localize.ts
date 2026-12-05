// ============================================================
//  MUSTERI DILI — Turkce / Ingilizce / Rusca / Arapca
//
//  Urun/Kategori/Koleksiyon/Popup tablolarinda her metin
//  alaninin yaninda "<alan>En/Ru/Ar" karsiligi var (bkz.
//  migration 20260905120000_multilang_content_fields,
//  20260905130000_popup_multilang). Turkce alan HER ZAMAN
//  doludur; cevirenler NULL OLABILIR — yonetici zaman icinde
//  doldurur.
//
//  pickLocalized: cevrilmis alan varsa onu, yoksa Turkceyi
//  doner. Boylece eksik ceviri BOS SAYFA degil, Turkce metin
//  gosterir — musteriye hicbir sey gostermemekten iyidir.
//
//  Bu dosya yalnizca apps/web tarafindan kullanilir; apps/admin
//  hala tum dilleri tek seferde duzenler ve bu secim mantigina
//  ihtiyac duymaz.
// ============================================================

export const CORE_LOCALES = ["tr", "en", "ru", "ar"] as const;
export type CoreLocale = (typeof CORE_LOCALES)[number];

export const DEFAULT_CORE_LOCALE: CoreLocale = "tr";

export function isCoreLocale(value: string): value is CoreLocale {
  return (CORE_LOCALES as readonly string[]).includes(value);
}

const FIELD_SUFFIX = { en: "En", ru: "Ru", ar: "Ar" } as const;

/**
 * `record[field]` Turkce, `record[field + "En"/"Ru"/"Ar"]` ceviri.
 *
 * Generic kisitlamasi gevsek tutuldu (Prisma'nin urettigi payload
 * tipleri alan bazinda cok farklilastigi icin tek bir ortak tip
 * yazmak pratik degil); cagiran taraf zaten hangi alanin var
 * oldugunu bilir.
 */
export function pickLocalized<Field extends string>(
  record: Record<Field, string | null> & Record<string, unknown>,
  field: Field,
  locale: CoreLocale,
): string | null {
  const base = record[field] ?? null;
  if (locale === "tr") return base;

  const key = `${field}${FIELD_SUFFIX[locale]}`;
  const translated = record[key];
  return typeof translated === "string" && translated.trim() ? translated : base;
}

/**
 * Ayni mantik ama sonuc bos olamaz — kart basliklari gibi
 * asla null OLMAMASI gereken alanlar icin.
 */
export function pickLocalizedRequired<Field extends string>(
  record: Record<Field, string> & Record<string, unknown>,
  field: Field,
  locale: CoreLocale,
): string {
  return (
    pickLocalized(record as Record<Field, string | null>, field, locale) ?? record[field]
  );
}

// ------------------------------------------------------------
//  SATIS DURUMU ETIKETLERI
//
//  Veritabanindan gelmez (AVAILABILITY_OPTIONS admin panelinde
//  Turkce sabit kalir — orasi bu dosyanin kapsami disinda).
//  Musteri tarafinda gosterilen etiketler burada, tek yerde.
// ------------------------------------------------------------

export const AVAILABILITY_LABELS: Record<
  CoreLocale,
  { inStock: string; outOfStock: string; unavailable: string; specialOrder: string; lowStock: (n: number) => string }
> = {
  tr: {
    inStock: "Stokta",
    outOfStock: "Tükendi",
    unavailable: "Şu anda elimizde bulunmuyor",
    specialOrder: "Özel sipariş",
    lowStock: (n) => `Son ${n} ürün`,
  },
  en: {
    inStock: "In stock",
    outOfStock: "Sold out",
    unavailable: "Currently unavailable",
    specialOrder: "Special order",
    lowStock: (n) => `Only ${n} left`,
  },
  ru: {
    inStock: "В наличии",
    outOfStock: "Распродано",
    unavailable: "Сейчас недоступно",
    specialOrder: "Под заказ",
    lowStock: (n) => `Осталось ${n} шт.`,
  },
  ar: {
    inStock: "متوفر",
    outOfStock: "نفدت الكمية",
    unavailable: "غير متوفر حاليًا",
    specialOrder: "طلب خاص",
    lowStock: (n) => `متبقٍ ${n} فقط`,
  },
};

// ------------------------------------------------------------
//  VARSAYILAN VARYANT ADI
//
//  Tek varyantli urunlerde panel varyanti otomatik "Standart"
//  adiyla olusturur (apps/admin/app/urunler/simple-actions.ts,
//  DEFAULT_VARIANT_NAME). Yonetici bunu cevirmeyi dusunmez;
//  ceviri bos ise bu sabit ad dile gore cevrilir.
// ------------------------------------------------------------

const DEFAULT_VARIANT_NAME = "Standart";

const DEFAULT_VARIANT_LABELS: Record<CoreLocale, string> = {
  tr: "Standart",
  en: "Standard",
  ru: "Стандарт",
  ar: "قياسي",
};

/** Varyant adi — panel cevirisi, yoksa "Standart" icin sabit ceviri, yoksa Turkce. */
export function localizeVariantName(
  variant: { name: string; nameEn?: string | null; nameRu?: string | null; nameAr?: string | null },
  locale: CoreLocale,
): string {
  const picked = pickLocalizedRequired(
    variant as Record<"name", string> & Record<string, unknown>,
    "name",
    locale,
  );
  return picked === DEFAULT_VARIANT_NAME ? DEFAULT_VARIANT_LABELS[locale] : picked;
}
