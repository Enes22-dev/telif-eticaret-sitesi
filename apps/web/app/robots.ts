import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";
import { SUPPORTED_LOCALES, UNPREFIXED_LOCALE } from "@/i18n/config";

// Kisisel/oturum sayfalari — her dil onekiyle ayrica yazilir
// (/en/hesabim/, /ar/sepet ...). "/api/" dilsizdir.
const PRIVATE_PATHS = [
  "/hesabim/",
  "/sepet",
  "/odeme",
  "/siparis/",
  "/giris",
  "/kayit",
  "/sifremi-unuttum",
  "/sifre-yenile",
  "/e-posta-dogrula",
  "/iki-adimli",
];

const PREFIXES = SUPPORTED_LOCALES.filter((l) => l !== UNPREFIXED_LOCALE).map((l) => `/${l}`);

export default function robots(): MetadataRoute.Robots {
  const base = SITE_URL;

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Bu yollar taranmamali:
        //  - /hesabim, /sepet, /odeme → kisisel ve oturum
        //    gerektiren sayfalar. Taranmalari hem gereksiz
        //    hem de arama sonuclarinda gorunmeleri kafa
        //    karistirici olur.
        //  - /api → uc noktalar
        //  - /siparis → siparis numarasi iceren adresler
        //
        // NOT: robots.txt bir GUVENLIK ONLEMI DEGILDIR.
        // Yalnizca iyi niyetli tarayicilara "burayi tarama"
        // der; saldirgan bu dosyayi okuyup tam tersini yapar.
        // Gercek koruma her zaman sunucu tarafi yetkilendirmedir.
        disallow: [
          "/api/",
          ...PRIVATE_PATHS,
          ...PREFIXES.flatMap((p) => PRIVATE_PATHS.map((path) => p + path)),
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
