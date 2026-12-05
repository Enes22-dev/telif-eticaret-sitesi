import { headers } from "next/headers";
import { validateSession, type ValidSession } from "./session";
import { getSessionToken } from "./cookies";

// ============================================================
//  ISTEK BAGLAMI
// ============================================================

/**
 * Istemci IP adresini cikarir.
 *
 * DIKKAT: x-forwarded-for basligi ISTEMCI TARAFINDAN TAKLIT
 * EDILEBILIR. Yalnizca guvenilir bir proxy'nin (Vercel, Nginx,
 * Cloudflare) arkasindayken anlamlidir; proxy bu basligi
 * kendisi yazar ve gelen degeri ezer.
 *
 * Bu deger tek basina GUVENLIK KARARI icin kullanilmaz.
 * Rate limit ve loglama icin kullanilir; kimlik dogrulama
 * her zaman oturum token'ina dayanir.
 */
export async function getClientIp(): Promise<string> {
  const h = await headers();

  // Vercel'in kendi basligi — proxy tarafindan yazilir.
  const vercelIp = h.get("x-vercel-forwarded-for");
  if (vercelIp) return vercelIp.split(",")[0].trim();

  // Cloudflare kullanilirsa.
  const cfIp = h.get("cf-connecting-ip");
  if (cfIp) return cfIp.trim();

  // Zincirin ILK degeri asil istemcidir; sonrakiler proxy'ler.
  const forwarded = h.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();

  return "unknown";
}

export async function getUserAgent(): Promise<string | null> {
  const h = await headers();
  // Asiri uzun User-Agent ile DB sisirilmesini engelle.
  return h.get("user-agent")?.slice(0, 512) ?? null;
}

/**
 * Mevcut oturumu dondurur, yoksa null.
 * Sayfa ve server action'larda kullanilir.
 */
export async function getSession(
  isAdmin = false,
): Promise<ValidSession | null> {
  const token = await getSessionToken(isAdmin);
  return validateSession(token);
}

/**
 * Oturum ZORUNLU. Yoksa hata firlatir.
 *
 * MADDE 1.2: her korumali islem kendi kontrolunu yapar.
 * Middleware'e tek basina guvenilmez — middleware atlanabilir,
 * yanlis eslesme kurali yazilabilir, edge runtime farkli davranabilir.
 */
export async function requireSession(
  isAdmin = false,
): Promise<ValidSession> {
  const session = await getSession(isAdmin);
  if (!session) {
    throw new UnauthorizedError();
  }
  return session;
}

/**
 * Admin yetkisi ZORUNLU.
 *
 * MADDE 1.1: rol cookie'den DEGIL, validateSession icinde
 * DB'den okunur. Kullanici cookie'ye "role: ADMIN" yazsa
 * bile hicbir etkisi olmaz.
 */
export async function requireAdmin(): Promise<ValidSession> {
  const session = await requireSession(true);

  if (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN") {
    throw new ForbiddenError();
  }

  // MADDE 3: admin icin 2FA zorunlu.
  if (!session.user.twoFactorEnabled) {
    throw new TwoFactorRequiredError();
  }

  return session;
}

/** Rol atama gibi islemler yalnizca super admin'e acik (Madde 10). */
export async function requireSuperAdmin(): Promise<ValidSession> {
  const session = await requireAdmin();

  if (session.user.role !== "SUPER_ADMIN") {
    throw new ForbiddenError();
  }

  return session;
}

// ============================================================
//  HATA TIPLERI
//
//  MADDE 21: mesajlar kullaniciya gosterilecek kadar genel.
//  Ic detay, kayit kimligi veya sorgu bilgisi TASIMAZ.
// ============================================================

export class UnauthorizedError extends Error {
  readonly status = 401;
  constructor() {
    super("Oturum acmaniz gerekiyor.");
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  readonly status = 403;
  constructor() {
    super("Bu islem icin yetkiniz yok.");
    this.name = "ForbiddenError";
  }
}

export class TwoFactorRequiredError extends Error {
  readonly status = 403;
  constructor() {
    super("Iki adimli dogrulama kurulumu gerekiyor.");
    this.name = "TwoFactorRequiredError";
  }
}