// ============================================================
//  MADDE 16.4 — Captcha token dogrulamasi
//
//  Widget'in sayfada gorunmesi HICBIR koruma saglamaz.
//  Saldirgan formu atlar, istegi dogrudan API'ye gonderir.
//  Token MUTLAKA sunucu tarafinda Cloudflare'e dogrulatilir.
// ============================================================

const VERIFY_URL =
  "https://challenges.cloudflare.com/turnstile/v0/siteverify";

type TurnstileResponse = {
  success: boolean;
  "error-codes"?: string[];
  challenge_ts?: string;
  hostname?: string;
};

/**
 * Turnstile token'ini dogrular.
 *
 * KONTROL SIRASI ONEMLI:
 *   1. Once ANAHTAR kontrolu
 *   2. Sonra TOKEN kontrolu
 *
 * Ters sirada olursa gelistirmede hicbir form gonderilemez:
 * widget kurulmadigi icin token bos gelir, fonksiyon anahtar
 * kontrolune ulasmadan reddeder ve "atlanabilir" mantigi
 * hicbir zaman calismaz.
 *
 * remoteIp: zorunlu degil ama gonderilmesi onerilir; Cloudflare
 * kendi risk sinyalleriyle karsilastirir.
 */
export async function verifyTurnstile(
  token: string | undefined | null,
  remoteIp?: string,
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;

  // ----------------------------------------------------------
  //  1. ANAHTAR KONTROLU
  //
  //  Anahtar tanimsiz, bos string veya yalnizca bosluk olabilir.
  //  .env icinde TURNSTILE_SECRET_KEY="" yazildiginda bos string
  //  gelir; trim() ile bosluk iceren degerleri de yakaliyoruz.
  // ----------------------------------------------------------
  if (!secret || secret.trim() === "") {
    // MADDE 0: production'da captcha SESSIZCE atlanamaz.
    // Yapilandirma eksikse istek reddedilir.
    if (process.env.NODE_ENV === "production") {
      console.error(
        "[turnstile] TURNSTILE_SECRET_KEY tanimli degil — istek reddedildi.",
      );
      return false;
    }

    // Gelistirmede widget henuz kurulmamis olabilir.
    // Uyari her seferinde yaziliyor: canliya cikarken
    // anahtari girmeyi unutma.
    console.warn(
      "[turnstile] Anahtar yok — GELISTIRMEDE dogrulama atlaniyor.",
    );
    return true;
  }

  // ----------------------------------------------------------
  //  2. TOKEN KONTROLU
  //
  //  Anahtar VARSA token da olmali. Bos token, widget'in
  //  atlandigini gosterir — reddedilir.
  // ----------------------------------------------------------
  if (!token || typeof token !== "string" || token.trim() === "") {
    console.warn("[turnstile] Token bos — istek reddedildi.");
    return false;
  }

  // Asiri uzun girdiyle Cloudflare'e gereksiz yuk bindirilmesin.
  if (token.length > 2048) {
    console.warn("[turnstile] Token cok uzun — istek reddedildi.");
    return false;
  }

  // ----------------------------------------------------------
  //  3. CLOUDFLARE DOGRULAMASI
  // ----------------------------------------------------------
  try {
    const body = new URLSearchParams({ secret, response: token });

    if (remoteIp && remoteIp !== "unknown") {
      body.append("remoteip", remoteIp);
    }

    const res = await fetch(VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
      // Cloudflare yanit vermezse istek sonsuza kadar beklemesin.
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      console.warn(`[turnstile] Cloudflare HTTP ${res.status}`);
      return false;
    }

    const data = (await res.json()) as TurnstileResponse;

    if (!data.success) {
      // Hata kodlari SUNUCUYA loglanir, kullaniciya GITMEZ —
      // hangi kontrolun tetiklendigini ele vermek saldirgana
      // yardim eder.
      console.warn("[turnstile] Dogrulama basarisiz:", data["error-codes"]);
      return false;
    }

    return true;
  } catch (error) {
    // Ag hatasi, zaman asimi vb.
    // MADDE 0: supheli durumda REDDET.
    console.error(
      "[turnstile] Dogrulama hatasi:",
      error instanceof Error ? error.message : "bilinmeyen",
    );
    return false;
  }
}