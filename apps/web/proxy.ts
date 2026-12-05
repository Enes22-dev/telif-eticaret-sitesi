import { NextResponse, type NextRequest } from "next/server";
import {
  LOCALE_HEADER,
  PATHNAME_HEADER,
  UNPREFIXED_LOCALE,
  isLocale,
  type Locale,
} from "./i18n/config";

// ============================================================
//  GUVENLIK HEADER'LARI — MADDE 20
//
//  Bu proxy (Next 16'da "middleware"in yeni adi) her istekte
//  calisir ve tarayiciya guvenlik politikalarini bildirir.
//
//  CALISMA ORTAMI: proxy varsayilan olarak Node.js'te calisir,
//  ama burada bilerek yalnizca Web API kullaniliyor (node:crypto,
//  fs yok) — CDN/edge'e tasinirsa da calissin. Rastgelelik icin
//  Web Crypto API.
//
//  ONEMLI: Middleware bir GUVENLIK SINIRI DEGILDIR.
//  Yetkilendirme burada YAPILMAZ — her server action ve her
//  veri erisimi kendi kontrolunu ayrica yapar (MADDE 1.2).
//  Middleware atlanabilir, yanlis eslesme kurali yazilabilir,
//  edge runtime farkli davranabilir. Yalnizca header ekler.
// ============================================================

/**
 * Edge uyumlu nonce uretimi.
 *
 * crypto.getRandomValues bir Web standardidir ve hem tarayicida
 * hem Edge runtime'da bulunur. Math.random KULLANILMAZ —
 * ongorulebilir oldugu icin CSP nonce'u anlamsiz hale getirir.
 */
function generateNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}

/**
 * CSP img-src icin izinli GORSEL KAYNAKLARI.
 *
 * Yuklenen gorseller mutlak bir adreste durur ve bu adres
 * ortama gore degisir:
 *
 *     yerel     http://localhost:3000/media/...
 *     uretim    https://telif-eticaret-sitesi.example/media/...
 *
 * Onceki hali yalnizca ALLOWED_MEDIA_HOSTS'a bakiyor ve basina
 * SABIT "https://" ekliyordu. Sonucu: medya adresi listeye hic
 * giremiyor, tarayici gorseli CSP geregi engelliyor ve panelde
 * bos kutu kaliyordu. Yerelde http oldugu icin sabit https
 * onekiyle eslesmesi de mumkun degildi.
 *
 * Artik adres ortam degiskeninden okunuyor ve PROTOKOL
 * KORUNUYOR. Yalnizca origin (sema + host + port) yaziliyor;
 * CSP zaten yol bazli kisitlama yapmaz.
 */
function imageSources(): string {
  const origins = new Set<string>();

  function add(raw: string | undefined) {
    if (!raw) return;
    const value = raw.trim();
    if (!value) return;

    try {
      // Sema yoksa https varsayilir (elle girilen alan adlari).
      const url = new URL(value.includes("://") ? value : `https://${value}`);
      if (url.protocol === "http:" || url.protocol === "https:") {
        origins.add(url.origin);
      }
    } catch {
      // Goreli adres ("/media"): ayni kaynak, 'self' zaten kapsar.
    }
  }

  add(process.env.NEXT_PUBLIC_MEDIA_URL);
  add(process.env.NEXT_PUBLIC_SUPABASE_URL);
  for (const host of (process.env.ALLOWED_MEDIA_HOSTS ?? "").split(",")) {
    add(host);
  }

  return [...origins].join(" ");
}

// ============================================================
//  DIL YONLENDIRMESI
//
//  Sayfalar app/[lang]/ altinda. Adres semasi (bkz.
//  i18n/config.ts):
//
//      /urun/x        -> ICERDE /tr/urun/x   (rewrite, adres degismez)
//      /en/urun/x     -> oldugu gibi          (lang = "en")
//      /tr/urun/x     -> 308 /urun/x          (tek kanonik adres)
//
//  Dilsiz yollar (api, media, llms.txt gibi dosyalar) [lang]
//  altinda DEGIL; onlara dokunulmaz.
//
//  Cerez / Accept-Language ile otomatik yonlendirme YOK —
//  dil yalnizca adresten belirlenir.
// ============================================================


type LocaleRoute =
  | { kind: "none" }
  | { kind: "redirect"; url: URL }
  | { kind: "rewrite"; url: URL; locale: Locale; canonicalPath: string }
  | { kind: "next"; locale: Locale; canonicalPath: string };

function isLocaleFreePath(pathname: string): boolean {
  if (pathname.startsWith("/api/") || pathname === "/api") return true;
  if (pathname.startsWith("/media/")) return true;
  if (pathname.startsWith("/_next/")) return true;
  // Son segmentte nokta: statik dosya / metadata rotasi
  // (llms.txt, favicon.ico, robots.txt, public/ altindakiler).
  const last = pathname.slice(pathname.lastIndexOf("/") + 1);
  return last.includes(".");
}

function resolveLocaleRoute(request: NextRequest): LocaleRoute {
  const { pathname, search } = request.nextUrl;
  if (isLocaleFreePath(pathname)) return { kind: "none" };

  const first = pathname.split("/")[1] ?? "";

  if (first === UNPREFIXED_LOCALE) {
    const url = request.nextUrl.clone();
    url.pathname = pathname.slice(first.length + 1) || "/";
    return { kind: "redirect", url };
  }

  if (isLocale(first)) {
    const rest = pathname.slice(first.length + 1) || "/";
    return { kind: "next", locale: first, canonicalPath: rest + search };
  }

  const url = request.nextUrl.clone();
  url.pathname = `/${UNPREFIXED_LOCALE}${pathname === "/" ? "" : pathname}`;
  return {
    kind: "rewrite",
    url,
    locale: UNPREFIXED_LOCALE,
    canonicalPath: pathname + search,
  };
}

export function proxy(request: NextRequest): NextResponse {
  // Her istek icin benzersiz nonce. Satir ici script'lerin
  // CSP tarafindan kabul edilmesi icin kullanilir.
  const nonce = generateNonce();

  const isDev = process.env.NODE_ENV !== "production";

  // YALNIZCA GELISTIRME: localhost:3000/admin → ayri calisan panel
  // (localhost:3001). Canlida bu yol YOKTUR — MADDE 8: panelin
  // adresi magazadan kesfedilmemeli; /admin orada normal 404 verir.
  // Hedef sabittir (istekten turetilmez) — acik yonlendirme olamaz.
  if (isDev) {
    const p = request.nextUrl.pathname;
    if (p === "/admin" || p.startsWith("/admin/")) {
      return NextResponse.redirect("http://localhost:3001/", 307);
    }
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);

  const route = resolveLocaleRoute(request);

  // /tr/... -> /... : Turkce'nin TEK adresi oneksiz olandir.
  // Iki adres ayni icerigi verirse arama motoru ikiye boler.
  if (route.kind === "redirect") {
    return NextResponse.redirect(route.url, 308);
  }

  // Istemcinin gonderdigi x-locale/x-pathname DAIMA ezilir.
  requestHeaders.delete(LOCALE_HEADER);
  requestHeaders.delete(PATHNAME_HEADER);
  if (route.kind !== "none") {
    requestHeaders.set(LOCALE_HEADER, route.locale);
    requestHeaders.set(PATHNAME_HEADER, route.canonicalPath);
  }

  const response =
    route.kind === "rewrite"
      ? NextResponse.rewrite(route.url, { request: { headers: requestHeaders } })
      : NextResponse.next({ request: { headers: requestHeaders } });

  // ----------------------------------------------------------
  //  CONTENT SECURITY POLICY
  //
  //  XSS'e karsi en guclu tarayici savunmasi. Bir saldirgan
  //  sayfaya script sokabilse bile, CSP o script'in
  //  calismasini engeller.
  // ----------------------------------------------------------
  const mediaHosts = imageSources();

  const csp = [
    // Varsayilan: yalnizca kendi kaynagimiz.
    `default-src 'self'`,

    // Script'ler: nonce'li satir ici + kendi kaynagimiz.
    // 'strict-dynamic': nonce ile yuklenen script'in
    // yukledigi alt script'ler de guvenilir sayilir.
    //
    // Gelistirmede 'unsafe-eval' gerekiyor (Turbopack HMR).
    // Production'da ASLA acilmaz.
    isDev
      ? `script-src 'self' 'unsafe-eval' 'unsafe-inline' https://challenges.cloudflare.com`
      : `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https://challenges.cloudflare.com`,

    // Stil: Next.js satir ici stil uretiyor, 'unsafe-inline'
    // kacinilmaz. Stil enjeksiyonu script kadar tehlikeli
    // degildir ama sifir risk de degildir.
    `style-src 'self' 'unsafe-inline'`,

    // Gorseller: kendi kaynagimiz + data URI + izin verilen
    // medya sunuculari (Supabase Storage vb.).
    `img-src 'self' data: blob:${mediaHosts ? " " + mediaHosts : ""}`,

    // Video: tanitim penceresi (popup) videosu. img-src ile
    // AYNI kaynak listesi — medya ayri bir alan adindan/CDN'den
    // servis edilirse 'self' yetmez, video CSP'ye takilir.
    `media-src 'self' blob:${mediaHosts ? " " + mediaHosts : ""}`,

    // Google Fonts next/font ile derleme aninda gomulur;
    // calisma zamaninda disari istek gitmez.
    `font-src 'self' data:`,

    // Baglantilar: kendi API'miz + Turnstile dogrulamasi.
    `connect-src 'self' https://challenges.cloudflare.com`,

    // iframe: yalnizca Turnstile ve banka 3DS sayfasi.
    // 3DS sayfasi iyzico alan adindan gelir; bu yuzden
    // frame-src tamamen kapatilamaz.
    `frame-src 'self' https://challenges.cloudflare.com https://*.iyzipay.com`,

    // Form gonderimi: yalnizca kendi kaynagimiz ve iyzico.
    // Bu satir, saldirganin sayfaya sahte form koyup
    // veriyi disari gondermesini engeller.
    `form-action 'self' https://*.iyzipay.com`,

    // MADDE 29 — Clickjacking. Sitemiz hicbir iframe
    // icinde acilamaz.
    `frame-ancestors 'none'`,

    // <base> etiketiyle goreli adreslerin yonlendirilmesi
    // engellenir.
    `base-uri 'self'`,

    // Nesne gomme (Flash, applet) tamamen kapali.
    `object-src 'none'`,

    // Production'da tum kaynaklar HTTPS'e yukseltilir.
    ...(isDev ? [] : [`upgrade-insecure-requests`]),
  ].join("; ");

  response.headers.set("Content-Security-Policy", csp);

  // ----------------------------------------------------------
  //  DIGER HEADER'LAR
  // ----------------------------------------------------------

  // MIME tipi tahminini kapatir. Tarayici sunucunun bildirdigi
  // tipe uyar; ".txt" uzantili bir dosyayi HTML sanip calistirmaz.
  response.headers.set("X-Content-Type-Options", "nosniff");

  // Clickjacking — CSP frame-ancestors'in eski tarayici karsiligi.
  response.headers.set("X-Frame-Options", "DENY");

  // Referer bilgisi: kendi sitemizde tam, disariya yalnizca
  // alan adi. Boylece siparis numarasi veya token iceren
  // adresler ucuncu taraflara sizmaz.
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  // Ihtiyac duymadigimiz tarayici ozelliklerini kapatiyoruz.
  // Bir XSS olsa bile kamera veya konum erisemez.
  response.headers.set(
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), magnetometer=()",
  );

  // Cross-origin izolasyonu: baska sitelerin sayfamiza
  // pencere referansiyla erismesini engeller.
  response.headers.set("Cross-Origin-Opener-Policy", "same-origin");

  // ----------------------------------------------------------
  //  CROSS-ORIGIN-RESOURCE-POLICY
  //
  //  Varsayilan "same-origin": bu kaynagi yalnizca ayni
  //  origin'deki sayfalar GOMEBILIR.
  //
  //  /media ICIN GECERSIZ. Yuklenen gorseller yonetim
  //  panelinden de gosteriliyor ve panel AYRI BIR ORIGIN'de
  //  calisiyor:
  //
  //      site   localhost:3000   /  telif-eticaret-sitesi.example
  //      panel  localhost:3001   /  telif-eticaret-sitesi.example
  //
  //  same-origin birakilirsa tarayici gorseli indirir ama
  //  <img> icinde CIZMEYI REDDEDER. Belirti kafa karistirici:
  //  adrese dogrudan gidildiginde gorsel acilir (ust seviye
  //  gezinme CORP'a tabi degil), panelde ise bos kalir.
  //
  //  Bunlar zaten HERKESE ACIK urun gorselleri; korunacak bir
  //  sey yok. "cross-origin" tam olarak bunun icin var:
  //  kaynagi "her yerden gomulmesi guvenli" diye isaretler.
  //
  //  NOT: "same-site" de bu iki alan adi icin yeterdi, ama
  //  panel baska bir alan adina tasinirsa gorseller sessizce
  //  kaybolurdu — teshisi zor bir ariza.
  // ----------------------------------------------------------
  const isPublicMedia = request.nextUrl.pathname.startsWith("/media/");

  response.headers.set(
    "Cross-Origin-Resource-Policy",
    isPublicMedia ? "cross-origin" : "same-origin",
  );

  // HSTS — yalnizca production.
  // Tarayiciya "bu siteye bir daha ASLA HTTP ile baglanma" der.
  // Gelistirmede acilirsa localhost HTTPS'e zorlanir ve
  // calismaz hale gelir.
  if (!isDev) {
    response.headers.set(
      "Strict-Transport-Security",
      "max-age=63072000; includeSubDomains; preload",
    );
  }

  // Sunucu teknolojisini gizle (MADDE 21).
  response.headers.delete("X-Powered-By");

  return response;
}

export const config = {
  matcher: [
    /*
     * Su yollar HARIC her istekte calis:
     *  - _next/static  (derlenmis dosyalar)
     *  - _next/image   (gorsel optimizasyonu)
     *  - favicon, robots, sitemap
     *
     * NOT: /api yollari DAHIL. Route handler'lar da
     * guvenlik header'lari almali.
     */
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)",
  ],
};