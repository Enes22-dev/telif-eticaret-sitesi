"use client";

// ============================================================
//  ADMIN PANELI GLOBAL ERROR — MADDE 21 / MADDE 8
//  Admin panelinde hatanin detayi ASLA disari cikmaz.
//  error.digest Sentry icin yapistirilabilir; id ve stack
//  numarasi kullaniciya gosterilmez.
// ============================================================

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  if (typeof window === "undefined") {
    console.error("[admin-error-boundary]", error);
  }

  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center gap-4 bg-red-50">
      <h1 className="text-2xl font-bold text-red-900">
        Yönetim panelinde bir hata oluştu
      </h1>
      <p className="max-w-md text-center text-sm text-red-700">
        Oturumunuz güvende. Sayfayı yenileyin veya daha sonra tekrar deneyin.
        Sorun devam ederse tekrar giriş yapmanız gerekebilir.
      </p>
      <button
        onClick={() => reset()}
        className="rounded-md bg-amber-600 px-5 py-2 text-sm font-medium text-white outline-offset-2 transition hover:bg-amber-700"
      >
        Yeniden dene
      </button>
    </main>
  );
}
