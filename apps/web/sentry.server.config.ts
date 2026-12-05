import * as Sentry from "@sentry/nextjs";
 
Sentry.init({
  dsn: process.env.SENTRY_DSN,
 
  // Gelistirmede kapali: yerel hatalar Sentry kotasini
  // tuketmesin ve gercek production hatalarini gizlemesin.
  enabled: process.env.NODE_ENV === "production",
 
  environment: process.env.NODE_ENV,
 
  // Ornekleme orani. Trafik artinca dusurulur.
  tracesSampleRate: 0.1,
 
  // ----------------------------------------------------------
  //  MADDE 14.2 — DATA SCRUBBING
  //
  //  Sentry varsayilan olarak istek govdesini, header'lari
  //  ve cerezleri yakalar. Bunlar sifre, oturum token'i,
  //  kart bilgisi ve kisisel veri icerebilir.
  //
  //  Hata takip servisinin kendisi bir veri sizinti noktasi
  //  haline gelmemeli.
  // ----------------------------------------------------------
  sendDefaultPii: false,
 
  beforeSend(event) {
    // Cerezleri TAMAMEN kaldir — oturum token'i icerir.
    if (event.request?.cookies) {
      delete event.request.cookies;
    }
 
    // Hassas header'lari temizle.
    if (event.request?.headers) {
      const sensitive = [
        "authorization",
        "cookie",
        "x-iyz-signature-v3",
        "x-iyzi-rnd",
        "x-csrf-token",
      ];
      for (const key of sensitive) {
        delete event.request.headers[key];
      }
    }
 
    // Istek govdesini KALDIR. Kart bilgisi, sifre ve
    // kisisel veri tasiyabilir. Hata ayiklama icin
    // gerekiyorsa ilgili alan elle eklenmelidir.
    if (event.request?.data) {
      event.request.data = "[REDACTED]";
    }
 
    // Sorgu parametrelerinden token'lari temizle.
    if (event.request?.query_string) {
      event.request.query_string = String(event.request.query_string)
        .replace(/(token|secret|key|password)=[^&]*/gi, "$1=[REDACTED]");
    }
 
    return event;
  },
 
  // Gurultu: kullanicidan kaynaklanan, bizim
  // duzeltemeyecegimiz hatalar.
  ignoreErrors: [
    "NEXT_REDIRECT",
    "NEXT_NOT_FOUND",
    "AbortError",
    "ResizeObserver loop limit exceeded",
  ],
});