"use client";

// ============================================================
//  GLOBAL HATA SINIRI
//
//  Yalnizca root layout'un KENDISI hata verirse devreye girer
//  (normal hatalar app/error.tsx'te yakalanir). Bu yuzden
//  kendi <html>/<body>'sini ve stillerini satir ici tasir —
//  layout render edilemedigi icin globals.css'e guvenilemez.
// ============================================================

// Kok layout coktugu icin sozluk/I18nProvider YOK — dil adresin
// ilk segmentinden cozulur (proxy'nin kuraliyla ayni: onek yoksa TR).
const TEXT = {
  tr: { title: "Bir şeyler ters gitti", body: "Beklenmedik bir hata oluştu. Lütfen sayfayı yenileyin.", code: "Hata kodu", retry: "Tekrar dene" },
  en: { title: "Something went wrong", body: "An unexpected error occurred. Please refresh the page.", code: "Error code", retry: "Try again" },
  ru: { title: "Что-то пошло не так", body: "Произошла непредвиденная ошибка. Пожалуйста, обновите страницу.", code: "Код ошибки", retry: "Повторить" },
  ar: { title: "حدث خطأ ما", body: "حدث خطأ غير متوقع. يرجى تحديث الصفحة.", code: "رمز الخطأ", retry: "حاول مجددًا" },
} as const;

type Lang = keyof typeof TEXT;

function currentLang(): Lang {
  if (typeof window === "undefined") return "tr";
  const first = window.location.pathname.split("/")[1] ?? "";
  return first === "en" || first === "ru" || first === "ar" ? first : "tr";
}

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const lang = currentLang();
  const x = TEXT[lang];

  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "1rem",
          padding: "1.5rem",
          textAlign: "center",
          background: "#0a0908",
          color: "#f2ede4",
          fontFamily: "ui-sans-serif, system-ui, sans-serif",
        }}
      >
        <p style={{ letterSpacing: "0.42em", color: "#e8ce8b", margin: 0 }}>
          TELIF_ETICARET
        </p>
        <h1 style={{ fontSize: "1.5rem", fontWeight: 400, margin: 0 }}>
          {x.title}
        </h1>
        <p style={{ maxWidth: "24rem", fontSize: "0.875rem", color: "#a9a29a" }}>
          {x.body}
        </p>
        {error.digest && (
          <p style={{ fontSize: "0.75rem", color: "#a9a29a" }}>
            {x.code}: <span dir="ltr">{error.digest}</span>
          </p>
        )}
        <button
          type="button"
          onClick={() => reset()}
          style={{
            marginTop: "0.5rem",
            padding: "0.75rem 2rem",
            borderRadius: "2px",
            border: "none",
            cursor: "pointer",
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            fontSize: "0.8125rem",
            background: "#c9a227",
            color: "#0a0908",
          }}
        >
          {x.retry}
        </button>
      </body>
    </html>
  );
}
