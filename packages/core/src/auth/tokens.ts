import { randomBytes, createHash, timingSafeEqual } from "node:crypto";

// ============================================================
//  MADDE 12 — Token uretimi ve saklama
//
//  Ham token SADECE kullaniciya gider (cookie veya e-posta linki).
//  Veritabaninda yalnizca SHA-256 hash'i saklanir.
//  Veritabani sizsa bile oturumlar ele gecirilemez.
// ============================================================

/**
 * 32 bayt kriptografik rastgelelik = 256 bit entropi.
 * base64url kodlamasi URL ve cookie icinde guvenle tasinir
 * (+, /, = karakterleri yok, kacis gerektirmez).
 *
 * Math.random() ASLA kullanilmaz — ongorulebilir.
 */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/**
 * Token'i DB'de saklanacak hale getirir.
 *
 * Neden bcrypt degil de SHA-256?
 *  - bcrypt yavas olmak icin tasarlandi; sifreler icin dogru,
 *    ama her istekte oturum dogrulamak icin cok pahali.
 *  - bcrypt her cagrida farkli salt uretir; hash'e gore
 *    indeksli arama yapilamaz, tum satirlari taramak gerekir.
 *  - Sifreler dusuk entropili (insan secer) oldugu icin yavas
 *    hash gerekir. Token 256 bit rastgele — kaba kuvvetle
 *    bulunmasi zaten imkansiz. Hizli hash yeterlidir.
 */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Iki hash'i sabit surede karsilastirir.
 *
 * Oturum dogrulamasinda indeksli arama yaptigimiz icin buna
 * ihtiyac duymayiz. Ancak tek kullanimlik token'lari (sifre
 * sifirlama, e-posta dogrulama) kullanici kimligine gore
 * bulup karsilastirdigimiz durumda gereklidir: normal string
 * karsilastirmasi ilk farkli karakterde durur ve gecen sure
 * dogru karakter sayisini ele verir.
 */
export function safeCompareHashes(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "hex");
  const bufB = Buffer.from(b, "hex");

  // timingSafeEqual farkli uzunlukta hata firlatir.
  // Uzunluk farki zaten gizli bilgi tasimaz.
  if (bufA.length !== bufB.length) return false;

  return timingSafeEqual(bufA, bufB);
}

// ============================================================
//  SURE SABITLERI
// ============================================================

export const SESSION_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 7 gun
export const SESSION_REMEMBER_ME_MS = 30 * 24 * 60 * 60 * 1000; // 30 gun

/**
 * Sliding expiration esigi.
 * Her istekte DB'ye yazmak pahali oldugu icin, oturum suresi
 * yalnizca son erisimden bu kadar zaman gectiyse uzatilir.
 */
export const SESSION_SLIDING_THRESHOLD_MS = 60 * 60 * 1000; // 1 saat

/** Admin oturumlari daha kisa yasar — Madde 8. */
export const ADMIN_SESSION_DURATION_MS = 8 * 60 * 60 * 1000; // 8 saat

/** Step-up auth gecerlilik suresi — Madde 12. */
export const STEP_UP_DURATION_MS = 10 * 60 * 1000; // 10 dakika

export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000; // 24 saat
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000; // 1 saat
export const EMAIL_CHANGE_TTL_MS = 60 * 60 * 1000; // 1 saat

export function expiresAt(durationMs: number): Date {
  return new Date(Date.now() + durationMs);
}