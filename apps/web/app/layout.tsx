import type { Metadata } from "next";
import {
  Amiri,
  Cormorant_Garamond,
  IBM_Plex_Sans_Arabic,
  Jost,
} from "next/font/google";
import { shouldShowBanner } from "./[lang]/cerez/actions";
import { CookieBanner } from "@/components/shop/cookie-banner";
import { ToastProvider } from "@/components/ui/toast";
import { getI18n, getLocale } from "@/i18n/server";
import { isRtl } from "@/i18n/config";
import { OG_LOCALE } from "@/lib/seo";
import { I18nProvider } from "@/i18n/client";
import "./globals.css";

// ============================================================
//  TIPOGRAFI — MADDE 9
//
//  Inter, Roboto, Open Sans ve sistem sans-serif KULLANILMAZ.
//
//  Cormorant Garamond: yuksek kontrastli serif. Genis harf
//  araligiyla buyuk harfe kuruldugunda logodaki oyma hissi
//  veriyor. Sadece basliklarda, olculu kullanilir.
//
//  Jost: geometrik grotesk. Futura soyundan; govde metninde
//  sicaklik yerine netlik saglar ve serif ile catismaz.
//
//  Ikisi de latin-ext destekler — Turkce karakterler bozulmaz.
//  Kiril (Rusca) glifleri de ikisinde var; `subsets` yalnizca
//  ON YUKLEMEYI secer, @font-face tum alt kumeleri icerir.
//
//  ARAPCA: iki fontta da Arap glifi yok. Yigina (globals.css
//  --font-display / --font-body) ikinci sirada eklenir;
//  tarayici glif glif duser. preload KAPALI — unicode-range
//  sayesinde yalnizca sayfada Arapca karakter varsa indirilir.
//    Amiri: klasik nesih, Cormorant'in serif ruhuna yakin.
//    IBM Plex Sans Arabic: sade, okunakli govde metni.
// ============================================================

const cormorant = Cormorant_Garamond({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500", "600"],
  variable: "--font-cormorant",
  display: "swap",
});

const jost = Jost({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500"],
  variable: "--font-jost",
  display: "swap",
});

const amiri = Amiri({
  weight: ["400", "700"],
  variable: "--font-arabic-display",
  display: "swap",
  preload: false,
});

const plexArabic = IBM_Plex_Sans_Arabic({
  weight: ["300", "400", "500"],
  variable: "--font-arabic-body",
  display: "swap",
  preload: false,
});

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();

  return {
    metadataBase: new URL(
      process.env.NEXT_PUBLIC_APP_URL ?? "https://telif-eticaret-sitesi.example",
    ),
    title: {
      default: t.home.metaTitle,
      template: "%s · (Telif)-ETicaret-Sitesi",
    },
    description: t.home.metaDescription,
    openGraph: {
      type: "website",
      locale: OG_LOCALE[locale],
      siteName: "(Telif)-ETicaret-Sitesi",
    },
    robots: { index: true, follow: true },
  };
}

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  /*
    Banner gosterilecek mi? Karar SUNUCUDA veriliyor.

    Istemcide karar verilseydi banner once gorunup sonra
    kaybolurdu (flash). Ayrica riza cerezi sunucu tarafinda
    okunuyor; tek kaynak orasi.
  */
  const [showCookieBanner, locale] = await Promise.all([
    shouldShowBanner(),
    // Middleware x-locale basligindan; api/media disindaki her
    // sayfa istegi icin set edilir. Arapca sagdan sola.
    getLocale(),
  ]);

  return (
    <html
      lang={locale}
      dir={isRtl(locale) ? "rtl" : "ltr"}
      className={`${cormorant.variable} ${jost.variable} ${amiri.variable} ${plexArabic.variable}`}
    >
      <body>
        <I18nProvider locale={locale}>
          <ToastProvider>
            {children}
            <CookieBanner show={showCookieBanner} />
          </ToastProvider>
        </I18nProvider>
      </body>
    </html>
  );
}