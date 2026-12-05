import { cookies } from "next/headers";

// ============================================================
//  MADDE 12 / MADDE 18 — Cookie guvenligi
// ============================================================

const IS_PROD = process.env.NODE_ENV === "production";

/**
 * "__Host-" oneki tarayici tarafindan zorunlu kilinan kurallar getirir:
 *   - Secure olmak ZORUNDA (yalnizca HTTPS)
 *   - Path "/" olmak ZORUNDA
 *   - Domain ozniteligi OLAMAZ
 *
 * Son madde onemli: Domain konulamadigi icin cookie alt alan
 * adlarina TASINMAZ. telif-eticaret-sitesi.example'de calisan bir XSS,
 * telif-eticaret-sitesi.example oturumunu goremez.
 *
 * Yerel gelistirmede HTTPS olmadigi icin onek kullanilamaz.
 */
export const SESSION_COOKIE = IS_PROD
  ? "__Host-telif-eticaret_session"
  : "telif-eticaret_session";

export const ADMIN_SESSION_COOKIE = IS_PROD
  ? "__Host-telif-eticaret_admin_session"
  : "telif-eticaret_admin_session";

// ------------------------------------------------------------
//  NOT: Step-up auth icin AYRI COOKIE KULLANILMIYOR.
//
//  Dogrulama Session tablosundaki stepUpAt alaninda tutulur
//  (packages/core/src/auth/stepup.ts). Gerekcesi:
//    - Ayri bir token baska bir oturuma tasinamaz.
//    - Oturum iptal edilince step-up da otomatik gecersiz olur;
//      ayrica temizleme adimi gerekmez.
//    - Islem bitince consumeStepUp() ile tuketilir; tek sifre
//      girisiyle arka arkaya kritik islem yapilamaz.
// ------------------------------------------------------------

type CookieOptions = {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax" | "strict";
  path: string;
  expires: Date;
};

function buildOptions(expires: Date, strict = false): CookieOptions {
  return {
    // JavaScript cookie'yi OKUYAMAZ. XSS olsa bile token calinamaz.
    httpOnly: true,

    // Yalnizca HTTPS uzerinden gonderilir.
    secure: IS_PROD,

    // CSRF savunmasinin ilk katmani (Madde 17).
    // "lax": normal link tiklamalarinda cookie gider, ama
    // capraz site POST isteklerinde GITMEZ.
    // Admin tarafinda "strict" kullaniriz — disaridan gelen
    // hicbir gezinmede cookie gonderilmez.
    sameSite: strict ? "strict" : "lax",

    // "__Host-" oneki bunu zorunlu kilar.
    path: "/",

    expires,
  };
}

export async function setSessionCookie(
  token: string,
  expires: Date,
  isAdmin = false,
): Promise<void> {
  const store = await cookies();
  store.set(
    isAdmin ? ADMIN_SESSION_COOKIE : SESSION_COOKIE,
    token,
    buildOptions(expires, isAdmin),
  );
}

export async function getSessionToken(
  isAdmin = false,
): Promise<string | undefined> {
  const store = await cookies();
  return store.get(isAdmin ? ADMIN_SESSION_COOKIE : SESSION_COOKIE)?.value;
}

/**
 * Cookie'yi siler.
 *
 * DIKKAT: Bu tek basina "cikis yapildi" anlamina GELMEZ.
 * Cagiran taraf mutlaka revokeSession() de calistirmalidir.
 * Aksi halde token'i kopyalamis biri oturumu kullanmaya devam eder.
 */
export async function clearSessionCookie(isAdmin = false): Promise<void> {
  const store = await cookies();
  store.delete(isAdmin ? ADMIN_SESSION_COOKIE : SESSION_COOKIE);
}