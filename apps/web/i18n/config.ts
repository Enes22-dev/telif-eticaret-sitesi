// ============================================================
//  MUSTERI DILI — YAPILANDIRMA
//
//  Turkce varsayilan ve URL'DE ONEKSIZ (mevcut SEO/backlink
//  korunur): /urun/x. Digerleri ISO kodu ile ONEKLI:
//  /en/urun/x, /ru/urun/x, /ar/urun/x — segment adlari
//  (urun, sepet, ...) HER DILDE AYNI kalir, yalnizca onek
//  degisir.
//
//  Cerez / Accept-Language ile OTOMATIK YONLENDIRME YOK —
//  dil tamamen adresten belirlenir, secici gercek bir
//  baglantiya gider.
// ============================================================

export const SUPPORTED_LOCALES = ["tr", "en", "ru", "ar"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "tr";

/** Onek ISTEMEYEN tek dil. */
export const UNPREFIXED_LOCALE: Locale = "tr";

export const RTL_LOCALES: readonly Locale[] = ["ar"];

export function isLocale(value: string): value is Locale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

export function isRtl(locale: Locale): boolean {
  return (RTL_LOCALES as readonly string[]).includes(locale);
}

export const LOCALE_LABELS: Record<Locale, string> = {
  tr: "TR",
  en: "EN",
  ru: "RU",
  ar: "AR",
};

export const LOCALE_NAMES: Record<Locale, string> = {
  tr: "Türkçe",
  en: "English",
  ru: "Русский",
  ar: "العربية",
};

/**
 * Bir dil icin URL oneki. Turkce icin BOS STRING doner —
 * `${localePrefix(locale)}/urun/x` her zaman dogru adresi uretir.
 */
export function localePrefix(locale: Locale): string {
  return locale === UNPREFIXED_LOCALE ? "" : `/${locale}`;
}

/**
 * Onek ekleyerek/degistirerek verilen path'i hedef dile tasir.
 * `path` onek ICERMEYEN, kanonik ("tr") bicimde olmalidir
 * (ornegin "/urun/x", "/").
 */
export function localizedPath(path: string, locale: Locale): string {
  const clean = path === "/" ? "" : path;
  return `${localePrefix(locale)}${clean}` || "/";
}

/**
 * Middleware'in istege yazdigi basliklar (bkz. proxy.ts,
 * i18n/server.ts). Burada durur cunku middleware next/headers
 * iceren server.ts'i import edemez.
 */
export const LOCALE_HEADER = "x-locale";
/** Onek ICERMEYEN (kanonik) path + sorgu — dil secici icin. */
export const PATHNAME_HEADER = "x-pathname";

/**
 * Site ici mutlak adresleri ("/urun/x") dile tasir. Dis
 * baglantilar, protokollu adresler ve "#..." oldugu gibi
 * kalir — yonetici panelden "https://..." girmis olabilir.
 */
export function localizeHref(path: string, locale: Locale): string {
  // Dis baglanti (https://, mailto:) oldugu gibi. "/" ile baslayip
  // GUVENLI OLMAYAN yol ("//x", "/\x") ana sayfaya cevrilir — eski
  // bir panel kaydi acik yonlendirmeye donusmesin.
  if (!path.startsWith("/")) return path;
  if (!isSafeRelativePathEdge(path)) return localizedPath("/", locale);
  return localizedPath(path, locale);
}

/**
 * Tarih/sayi bicimlendirme icin BCP 47 etiketi. Arapcada
 * rakamlar Latin tutulur (-u-nu-latn): fiyatlar ve siparis
 * numaralari zaten Latin rakamla; ayni sayfada iki rakam
 * sistemi karisik gorunmesin.
 */
export const INTL_LOCALE: Record<Locale, string> = {
  tr: "tr-TR",
  en: "en-GB",
  ru: "ru-RU",
  ar: "ar-u-nu-latn",
};

/**
 * core/security/safe-path.ts ile AYNI kural. Buradaki kopya,
 * proxy.ts bu dosyayi import ettigi icin (prisma'yi pakete
 * cekmemek adina). Degisiklik HER IKISINE de yapilmali.
 */
function isSafeRelativePathEdge(value: string): boolean {
  if (value.length === 0 || value.length > 2048) return false;
  if (!value.startsWith("/") || value.startsWith("//")) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\\\s\u0000-\u001f\u007f]/.test(value)) return false;
  if (/^\/%(2f|5c)/i.test(value)) return false;
  return true;
}
