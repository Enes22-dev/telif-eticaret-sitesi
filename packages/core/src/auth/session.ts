import { prisma } from "@telif-eticaret/db";
import type { Role } from "@telif-eticaret/db";
import {
  generateToken,
  hashToken,
  expiresAt,
  SESSION_DURATION_MS,
  SESSION_REMEMBER_ME_MS,
  ADMIN_SESSION_DURATION_MS,
  SESSION_SLIDING_THRESHOLD_MS,
} from "./tokens";

// ============================================================
//  MADDE 12 — Oturum yonetimi
//  Auth.js / Lucia KULLANILMIYOR. Kendi implementasyonumuz.
// ============================================================

export type SessionUser = {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  emailVerified: Date | null;
  twoFactorEnabled: boolean;
};

export type ValidSession = {
  sessionId: string;
  user: SessionUser;
};

const USER_SELECT = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  emailVerified: true,
  twoFactorEnabled: true,
  isSuspended: true,
  isAnonymized: true,
} as const;

type CreateSessionInput = {
  userId: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  rememberMe?: boolean;
  isAdminSession?: boolean;
  /**
   * Sifre dogrulandi ama 2FA bekleniyor.
   * Bu oturum promoteSession() cagrilana kadar normal
   * isteklerde GECERSIZDIR.
   */
  pendingTwoFactor?: boolean;
};

/**
 * Yeni oturum olusturur.
 *
 * DONEN HAM TOKEN SADECE BURADA GORULUR. Cagiran taraf onu
 * cookie'ye yazar ve unutur; bir daha hicbir yerden okunamaz.
 */
export async function createSession(input: CreateSessionInput): Promise<{
  token: string;
  expiresAt: Date;
}> {
  const token = generateToken();
  const tokenHash = hashToken(token);

  // 2FA bekleyen oturum kisa yasar: kullanici kodu girmezse
  // yarim kalmis oturum saatlerce acik durmasin.
  const duration = input.pendingTwoFactor
    ? 10 * 60 * 1000 // 10 dakika
    : input.isAdminSession
      ? ADMIN_SESSION_DURATION_MS
      : input.rememberMe
        ? SESSION_REMEMBER_ME_MS
        : SESSION_DURATION_MS;

  const expires = expiresAt(duration);

  await prisma.session.create({
    data: {
      userId: input.userId,
      tokenHash, // ham token ASLA yazilmaz
      expiresAt: expires,
      ipAddress: input.ipAddress ?? null,
      userAgent: input.userAgent ?? null,
      deviceLabel: parseDeviceLabel(input.userAgent),
      pendingTwoFactor: input.pendingTwoFactor ?? false,
    },
  });

  return { token, expiresAt: expires };
}

/**
 * Cookie'den gelen ham token'i dogrular.
 *
 * Basarisiz her durumda null doner — cagiran taraf "oturum yok"
 * disinda bir bilgi ogrenemez. Suresi mi doldu, iptal mi edildi,
 * hesap mi askida: hicbiri disariya sizmaz.
 */
export async function validateSession(
  token: string | undefined,
): Promise<ValidSession | null> {
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      expiresAt: true,
      revokedAt: true,
      lastActive: true,
      pendingTwoFactor: true,
      user: { select: USER_SELECT },
    },
  });

  if (!session) return null;
  if (session.revokedAt) return null;
  if (session.expiresAt < new Date()) return null;

  // MADDE 3 — 2FA tamamlanmamis oturum GECERSIZDIR.
  // Bu kontrol olmadan, sifreyi bilen saldirgan 2FA adimini
  // atlayip dogrudan korumali sayfalara gidebilirdi.
  if (session.pendingTwoFactor) return null;

  // MADDE 10: rol ve hesap durumu HER ISTEKTE DB'den okunur.
  // Cookie icindeki hicbir iddiaya guvenilmez.
  if (session.user.isSuspended) return null;
  if (session.user.isAnonymized) return null;

  // Sliding expiration — her istekte degil, esik asilinca yazilir.
  if (Date.now() - session.lastActive.getTime() > SESSION_SLIDING_THRESHOLD_MS) {
    await touchSession(session.id);
  }

  return { sessionId: session.id, user: toSessionUser(session.user) };
}

/**
 * 2FA adimi icin bekleyen oturumu okur.
 *
 * validateSession bu oturumlari REDDEDER; yalnizca bu fonksiyon
 * gorur. Boylece bekleyen oturum tek bir ise yarar: kod girmek.
 */
export async function validatePendingSession(
  token: string | undefined,
): Promise<ValidSession | null> {
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    select: {
      id: true,
      expiresAt: true,
      revokedAt: true,
      pendingTwoFactor: true,
      user: { select: USER_SELECT },
    },
  });

  if (!session) return null;
  if (session.revokedAt) return null;
  if (session.expiresAt < new Date()) return null;
  if (!session.pendingTwoFactor) return null; // zaten tamamlanmis
  if (session.user.isSuspended || session.user.isAnonymized) return null;

  return { sessionId: session.id, user: toSessionUser(session.user) };
}

/**
 * 2FA basariyla dogrulandi — oturumu tam yetkili hale getirir.
 *
 * Sure de uzatilir: bekleyen oturum 10 dakikalikti.
 */
export async function promoteSession(
  sessionId: string,
  options: { rememberMe?: boolean; isAdminSession?: boolean } = {},
): Promise<Date> {
  const duration = options.isAdminSession
    ? ADMIN_SESSION_DURATION_MS
    : options.rememberMe
      ? SESSION_REMEMBER_ME_MS
      : SESSION_DURATION_MS;

  const expires = expiresAt(duration);

  await prisma.session.update({
    where: { id: sessionId },
    data: {
      pendingTwoFactor: false,
      expiresAt: expires,
      lastActive: new Date(),
    },
  });

  return expires;
}

/**
 * Son erisim zamanini gunceller ve sureyi uzatir.
 * Hata yutulur: bu islem basarisiz olsa bile istek calismali.
 */
async function touchSession(sessionId: string): Promise<void> {
  try {
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      select: { expiresAt: true, createdAt: true },
    });
    if (!session) return;

    // Orijinal sureyi koru: "beni hatirla" secilmisse 30 gun,
    // secilmemisse 7 gun uzatilir.
    const originalDuration =
      session.expiresAt.getTime() - session.createdAt.getTime();

    await prisma.session.update({
      where: { id: sessionId },
      data: { lastActive: new Date(), expiresAt: expiresAt(originalDuration) },
    });
  } catch {
    // Sessizce gec — oturum gecerliligi zaten dogrulandi.
  }
}

/** Tek oturumu iptal eder (logout veya uzaktan kapatma). */
export async function revokeSession(sessionId: string): Promise<void> {
  await prisma.session.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Kullanicinin TUM oturumlarini iptal eder.
 *
 * MADDE 12 / 15.3: sifre degisimi, e-posta degisimi ve hesap
 * anonimlestirme sonrasi ZORUNLU. Oturumu calan saldirgan
 * boylece disari atilir.
 */
export async function revokeAllUserSessions(
  userId: string,
  exceptSessionId?: string,
): Promise<number> {
  const result = await prisma.session.updateMany({
    where: {
      userId,
      revokedAt: null,
      ...(exceptSessionId ? { id: { not: exceptSessionId } } : {}),
    },
    data: { revokedAt: new Date() },
  });
  return result.count;
}

/**
 * Kullanicinin aktif oturumlarini listeler (Madde 12).
 *
 * tokenHash ASLA select edilmez (Madde 25 — response security).
 * Bekleyen oturumlar da gosterilmez: henuz tamamlanmamis
 * bir giris denemesi "aktif oturum" degildir.
 */
export async function listActiveSessions(userId: string) {
  return prisma.session.findMany({
    where: {
      userId,
      revokedAt: null,
      pendingTwoFactor: false,
      expiresAt: { gt: new Date() },
    },
    select: {
      id: true,
      ipAddress: true,
      deviceLabel: true,
      lastActive: true,
      createdAt: true,
    },
    orderBy: { lastActive: "desc" },
  });
}

/**
 * Belirli bir oturumu, SAHIBI oldugunu dogrulayarak iptal eder.
 *
 * MADDE 1.3 (IDOR): sadece sessionId ile silmek yetmez.
 * Sorguya userId filtresi konur; baskasinin oturumunu kapatamaz.
 */
export async function revokeOwnSession(
  userId: string,
  sessionId: string,
): Promise<boolean> {
  const result = await prisma.session.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
  return result.count > 0;
}

/**
 * Suresi dolmus ve iptal edilmis oturumlari temizler.
 * Zamanlanmis is olarak calistirilir (gunluk).
 */
export async function cleanupExpiredSessions(): Promise<number> {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const result = await prisma.session.deleteMany({
    where: {
      OR: [{ expiresAt: { lt: new Date() } }, { revokedAt: { lt: cutoff } }],
    },
  });
  return result.count;
}

// ============================================================
//  YARDIMCI
// ============================================================

function toSessionUser(user: {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  emailVerified: Date | null;
  twoFactorEnabled: boolean;
}): SessionUser {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    emailVerified: user.emailVerified,
    twoFactorEnabled: user.twoFactorEnabled,
  };
}

/**
 * User-Agent'tan okunabilir cihaz etiketi cikarir.
 * Kullaniciya "hangi cihaz bu?" sorusunu cevaplamasi icin.
 * Guvenlik karari icin KULLANILMAZ — User-Agent kolayca taklit edilir.
 */
function parseDeviceLabel(userAgent?: string | null): string | null {
  if (!userAgent) return null;

  const ua = userAgent.toLowerCase();

  let os = "Bilinmeyen sistem";
  if (ua.includes("windows")) os = "Windows";
  else if (ua.includes("android")) os = "Android";
  else if (ua.includes("iphone") || ua.includes("ipad")) os = "iOS";
  else if (ua.includes("mac os")) os = "macOS";
  else if (ua.includes("linux")) os = "Linux";

  let browser = "Bilinmeyen tarayici";
  if (ua.includes("edg/")) browser = "Edge";
  else if (ua.includes("chrome/") && !ua.includes("edg/")) browser = "Chrome";
  else if (ua.includes("firefox/")) browser = "Firefox";
  else if (ua.includes("safari/") && !ua.includes("chrome/")) browser = "Safari";

  return `${browser} · ${os}`;
}