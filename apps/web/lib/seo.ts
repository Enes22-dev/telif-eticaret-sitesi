import type { Metadata } from "next";
import {
  SUPPORTED_LOCALES,
  UNPREFIXED_LOCALE,
  localizedPath,
  type Locale,
} from "@/i18n/config";
import { getLocale } from "@/i18n/server";

// ============================================================
//  SEO YARDIMCILARI
//
//  Her sayfa KENDI kanonik adresini bildirir. Kanonik etiket
//  olmadan, ayni icerige birden fazla adresten ulasilinca
//  (utm parametreleri, buyuk/kucuk harf, sondaki eğik çizgi)
//  arama motoru bunlari ayri sayfa sanar ve siralama boluner.
//
//  Adres GORELI verilir ("/hakkimizda"); Next, layout'taki
//  metadataBase ile birlestirip tam adrese cevirir. Boylece
//  alan adi yerelde ve uretimde farkli olsa bile kod ayni kalir.
//
//  COK DIL: kanonik adres SAYFANIN KENDI DILINDEKI adrestir
//  (/en/hakkimizda kendini gosterir, Turkceyi degil) ve her
//  sayfa hreflang ile diger dillerdeki karsiliklarini bildirir.
//  x-default oneksiz Turkce adrestir.
// ============================================================

/** Open Graph og:locale bicimi (dil_BOLGE). */
export const OG_LOCALE: Record<Locale, string> = {
  tr: "tr_TR",
  en: "en_GB",
  ru: "ru_RU",
  ar: "ar_AR",
};

/**
 * Kanonik (oneksiz) path icin dil alternatifleri + kanonik.
 * Urun/koleksiyon gibi kendi Metadata'sini yazan sayfalar da
 * bunu kullanir.
 */
export function localeAlternates(path: string, locale: Locale): Metadata["alternates"] {
  const clean = path.startsWith("/") ? path : `/${path}`;
  const languages: Record<string, string> = {};
  for (const l of SUPPORTED_LOCALES) languages[l] = localizedPath(clean, l);
  languages["x-default"] = localizedPath(clean, UNPREFIXED_LOCALE);
  return { canonical: localizedPath(clean, locale), languages };
}

/** Istegin dilinde alternates + og alanlari. */
export async function localizedSeo(path: string) {
  const locale = await getLocale();
  const alternates = localeAlternates(path, locale);
  return {
    locale,
    alternates,
    url: alternates?.canonical as string,
    ogLocale: OG_LOCALE[locale],
    ogAlternateLocale: SUPPORTED_LOCALES.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
  };
}

export const SITE_URL = (
  process.env.NEXT_PUBLIC_APP_URL ?? "https://telif-eticaret-sitesi.example"
).replace(/\/+$/, "");

type PageMetaOptions = {
  /** Sekmede ve arama sonucunda gorunen baslik. */
  title?: string;
  /** Arama sonucundaki aciklama satiri. 150-160 karakter idealdir. */
  description?: string;
  /** Sayfanin goreli adresi, ornegin "/hakkimizda". */
  path: string;
  /** false ise sayfa arama motorlarindan gizlenir. */
  index?: boolean;
  /** Paylasim gorseli adresleri (mutlak). */
  images?: string[];
};

/**
 * Bir sayfa icin Metadata uretir: kanonik adres + Open Graph
 * her zaman doldurulur, boylece tek tek yazmak gerekmez.
 */
export async function pageMeta({
  title,
  description,
  path,
  index = true,
  images,
}: PageMetaOptions): Promise<Metadata> {
  const seo = await localizedSeo(path);

  return {
    ...(title !== undefined ? { title } : {}),
    ...(description !== undefined ? { description } : {}),
    alternates: seo.alternates,
    ...(index ? {} : { robots: { index: false, follow: false } }),
    openGraph: {
      type: "website",
      siteName: "(Telif)-ETicaret-Sitesi",
      url: seo.url,
      locale: seo.ogLocale,
      alternateLocale: seo.ogAlternateLocale,
      ...(title !== undefined ? { title } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(images ? { images } : {}),
    },
  };
}
