import { headers } from "next/headers";
import { randomBytes, createHmac, timingSafeEqual } from "node:crypto";

// ============================================================
//  CSRF KORUMASI — MADDE 17
//
//  Ikinci savunma katmani. Ilk katman SameSite cookie'lerdir
//  (auth/cookies.ts): tarayici capraz site isteklerinde
//  cookie gondermez.
//
//  Neden ikinci katman gerekli:
//    - Eski tarayicilar SameSite'i desteklemeyebilir
//    - SameSite=Lax, ust seviye GET gezinmelerinde cookie
//      gonderir; bir GET ucu yanlislikla durum degistirirse
//      korunmasiz kalir
//    - Ayni siteden gelen alt alan adi saldirilari
//
//  Next.js Server Action'lari kaynak dogrulamasini KENDI
//  yapar. Bu modul ROUTE HANDLER'lar icindir; oralarda
//  otomatik koruma YOKTUR.
// ============================================================

const TOKEN_TTL_MS = 4 * 60 * 60 * 1000; // 4 saat

// ============================================================
//  1. KAYNAK DOGRULAMA (Origin / Referer)
// ============================================================

/**
 * Izin verilen kaynaklari doner.
 *
 * Yalnizca KENDI alan adlarimiz. Wildcard veya "*" ASLA
 * kullanilmaz (MADDE 19).
 */
function allowedOrigins(): string[] {
  const list = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.NEXT_PUBLIC_ADMIN_URL,
  ].filter((v): v is string => Boolean(v));

  // Gelistirmede localhost portlari.
  if (process.env.NODE_ENV !== "production") {
    list.push("http://localhost:3000", "http://localhost:3001");
  }

  return list;
}

/**
 * Istegin kendi sitemizden geldigini dogrular.
 *
 * Origin basligi tarayici tarafindan SET EDILIR ve
 * JavaScript ile degistirilemez. Bu yuzden guvenilirdir —
 * ama yalnizca tarayici istekleri icin. Sunucu-sunucu
 * cagrilarinda (webhook gibi) Origin bulunmaz; oralarda
 * imza dogrulamasi kullanilir.
 */
export async function verifyRequestOrigin(): Promise<boolean> {
  const h = await headers();

  const origin = h.get("origin");
  const allowed = allowedOrigins();

  if (origin) {
    return allowed.includes(origin);
  }

  // Origin yoksa Referer'a bakariz. Bazi eski tarayicilar
  // ve bazi gizlilik eklentileri Origin gondermez.
  const referer = h.get("referer");

  if (referer) {
    try {
      const url = new URL(referer);
      return allowed.includes(url.origin);
    } catch {
      return false;
    }
  }

  // Ikisi de yoksa REDDET. Mesru bir tarayici istegi en az
  // birini gonderir; ikisi de yoksa istek tarayicidan
  // gelmiyor demektir.
  return false;
}

// ============================================================
//  2. CSRF TOKEN (double-submit deseni)
// ============================================================

function secret(): string {
  const value = process.env.SESSION_SECRET;
  if (!value) throw new Error("SESSION_SECRET tanimli degil.");
  return value;
}

/**
 * Oturuma bagli CSRF token'i uretir.
 *
 * Token OTURUM KIMLIGINE baglanir. Rastgele bir deger
 * yeterli olmaz: saldirgan kendi oturumundan token alip
 * kurbanin istegine koyabilirdi. Oturum kimligi imzaya
 * dahil oldugu icin token baska bir oturumda gecersizdir.
 *
 * Bicim: <rastgele>.<sonKullanma>.<imza>
 */
export function generateCsrfToken(sessionId: string): string {
  const nonce = randomBytes(16).toString("base64url");
  const expires = Date.now() + TOKEN_TTL_MS;

  const signature = createHmac("sha256", secret())
    .update(`${sessionId}.${nonce}.${expires}`)
    .digest("base64url");

  return `${nonce}.${expires}.${signature}`;
}

/**
 * CSRF token'ini dogrular.
 *
 * Sabit surede karsilastirma yapilir: normal esitlik
 * gecen sureyle kac karakterin dogru oldugunu ele verir.
 */
export function verifyCsrfToken(
  token: string | null | undefined,
  sessionId: string,
): boolean {
  if (!token) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const [nonce, expiresStr, providedSignature] = parts;

  const expires = Number(expiresStr);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;

  const expected = createHmac("sha256", secret())
    .update(`${sessionId}.${nonce}.${expires}`)
    .digest("base64url");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(providedSignature, "utf8");

  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}

// ============================================================
//  3. BIRLESIK KONTROL
// ============================================================

export type CsrfCheckResult =
  | { ok: true }
  | { ok: false; reason: "ORIGIN" | "TOKEN" };

/**
 * Route handler'lar icin tam CSRF kontrolu.
 *
 * Iki katman birlikte calisir: kaynak dogrulamasi
 * gecse bile token gecersizse istek reddedilir.
 */
export async function checkCsrf(
  token: string | null | undefined,
  sessionId: string,
): Promise<CsrfCheckResult> {
  const originOk = await verifyRequestOrigin();
  if (!originOk) return { ok: false, reason: "ORIGIN" };

  const tokenOk = verifyCsrfToken(token, sessionId);
  if (!tokenOk) return { ok: false, reason: "TOKEN" };

  return { ok: true };
}