import { headers } from "next/headers";
import {
  LOCALE_HEADER,
  PATHNAME_HEADER,
  DEFAULT_LOCALE,
  isLocale,
  INTL_LOCALE,
  localizeHref,
  type Locale,
} from "./config";
import type { Dictionary } from "./dictionaries/tr";

// ============================================================
//  MUSTERI DILI — SUNUCU TARAFI
//
//  Dil middleware'de adresten cozulur ve istek basligina
//  (x-locale) yazilir. Kok layout [lang] segmentinin USTUNDE
//  durdugu icin (api/media rotalari dilsiz) params'tan
//  okuyamiyor; bu yuzden tek kaynak baslik.
//
//  Baslik middleware tarafindan HER ISTEKTE UZERINE YAZILIR —
//  istemcinin gonderdigi bir x-locale hicbir sey degistirmez.
//  Yine de isLocale ile dogrulanir; gecersiz deger Turkceye
//  duser.
// ============================================================

export async function getLocale(): Promise<Locale> {
  const value = (await headers()).get(LOCALE_HEADER);
  return value && isLocale(value) ? value : DEFAULT_LOCALE;
}

/** Istegin onek icermeyen path'i + sorgu dizesi ("/urun/x?v=1"). */
export async function getCanonicalPath(): Promise<string> {
  return (await headers()).get(PATHNAME_HEADER) ?? "/";
}

const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  tr: () => import("./dictionaries/tr").then((m) => m.default),
  en: () => import("./dictionaries/en").then((m) => m.default),
  ru: () => import("./dictionaries/ru").then((m) => m.default),
  ar: () => import("./dictionaries/ar").then((m) => m.default),
};

export async function getDictionary(locale?: Locale): Promise<Dictionary> {
  return dictionaries[locale ?? (await getLocale())]();
}

/**
 * Tek cagrida dil + sozluk + adres ureteci. Sunucu
 * bilesenlerinde tipik kullanim:
 *
 *   const { t, href } = await getI18n();
 *   <Link href={href("/sepet")}>{t.header.cart}</Link>
 */
export async function getI18n() {
  const locale = await getLocale();
  const t = await getDictionary(locale);
  return {
    locale,
    t,
    href: (path: string) => localizeHref(path, locale),
    /** Tarih/sayi bicimi icin: toLocaleDateString(intl, ...). */
    intl: INTL_LOCALE[locale],
  };
}

