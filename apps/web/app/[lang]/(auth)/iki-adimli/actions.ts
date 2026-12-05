"use server";

import { prisma } from "@telif-eticaret/db";
import { redirect } from "next/navigation";
import {
  generateTotpSecret,
  buildTotpUri,
  generateQrDataUrl,
  encryptSecret,
  verifyTotp,
  generateBackupCodes,
  verifyBackupCode,
  verifyPassword,
  requireSession,
  getClientIp,
  getUserAgent,
  getSessionToken,
  setSessionCookie,
  clearSessionCookie,
  validatePendingSession,
  promoteSession,
  revokeSession,
  revokeAllUserSessions,
  checkRateLimit,
  clearRateLimit,
  logSecurityEvent,
} from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  --- KURULUM (Hesabim > Guvenlik) ---
//  startTotpSetupAction()        → { secret, uri, qrDataUrl }
//  confirmTotpSetupAction(_, fd) → name="code"
//                                  basarida yedek kodlar doner
//  disableTotpAction(_, fd)      → name="password"
//
//  --- GIRIS 2. ADIMI (/iki-adimli) ---
//  verifyTwoFactorLoginAction(_, fd)
//    name="code"        (6 haneli TOTP)
//    name="backupCode"  (alternatif, ABCDE-FGHJK)
//  cancelTwoFactorAction()
// ============================================================

export type TwoFactorState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string; backupCodes?: string[] };

// ============================================================
//  1. KURULUMU BASLAT
// ============================================================

/**
 * Yeni secret uretir ve DB'ye SIFRELI olarak yazar,
 * ancak 2FA'yi HENUZ ETKINLESTIRMEZ.
 *
 * Neden iki adim: kullanici QR'i okutup calistigini
 * dogrulamadan 2FA acilirsa, uygulama yanlis kurulmussa
 * hesabina bir daha giremez.
 */
export async function startTotpSetupAction(): Promise<
  | { ok: true; secret: string; uri: string; qrDataUrl: string | null }
  | { ok: false; message: string }
> {
  const { t } = await getI18n();
  const session = await requireSession();

  // Zaten aciksa yeniden kurulum yapilamaz; once kapatilmali.
  // Aksi halde oturumu calan biri secret'i degistirip
  // gercek sahibi disarida birakabilir.
  if (session.user.twoFactorEnabled) {
    return { ok: false, message: t.twoFactor.alreadyEnabled };
  }

  const secret = generateTotpSecret();
  const uri = buildTotpUri(session.user.email, secret);

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      twoFactorSecret: encryptSecret(secret), // AES-256-GCM
      twoFactorEnabled: false, // henuz DEGIL
      twoFactorLastUsedStep: null,
    },
  });

  // MADDE 11 — QR SUNUCUDA uretilir.
  // Harici bir servise gonderilseydi secret o servise
  // gitmis olurdu; ikinci faktor anlamsizlasirdi.
  const qrDataUrl = await generateQrDataUrl(uri);

  // Ham secret yalnizca bu yanitta doner; DB'de sifreli.
  // Loglanmaz, hata mesajina konmaz.
  return { ok: true, secret, uri, qrDataUrl };
}

// ============================================================
//  2. KURULUMU ONAYLA
// ============================================================

export async function confirmTotpSetupAction(
  _prev: TwoFactorState,
  formData: FormData,
): Promise<TwoFactorState> {
  const { t } = await getI18n();
  const session = await requireSession();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const rl = await checkRateLimit("twoFactor", `setup:${session.user.id}`);
  if (!rl.success) {
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const code = String(formData.get("code") ?? "");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      twoFactorSecret: true,
      twoFactorEnabled: true,
      twoFactorLastUsedStep: true,
    },
  });

  if (!user?.twoFactorSecret || user.twoFactorEnabled) {
    return {
      status: "error",
      message: t.twoFactor.setupNotStarted,
    };
  }

  const result = await verifyTotp(
    code,
    user.twoFactorSecret,
    user.twoFactorLastUsedStep,
  );

  if (!result.valid) {
    await logSecurityEvent({
      type: "TWO_FACTOR_FAILED",
      userId: session.user.id,
      ipAddress: ip,
      userAgent,
      detail: "Kurulum dogrulamasi basarisiz",
    });
    return { status: "error", message: t.twoFactor.invalidCode };
  }

  // Kod calisiyor — artik etkinlestirebiliriz.
  const backup = generateBackupCodes();

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      twoFactorEnabled: true,
      twoFactorLastUsedStep: result.usedStep,
      twoFactorBackupCodes: backup.hashed, // yalnizca hash'ler
    },
  });

  await clearRateLimit("twoFactor", `setup:${session.user.id}`);

  await logSecurityEvent({
    type: "LOGIN_SUCCESS",
    userId: session.user.id,
    ipAddress: ip,
    userAgent,
    detail: "Iki adimli dogrulama etkinlestirildi",
  });

  // Ham yedek kodlar SADECE BURADA doner, bir daha gosterilmez.
  return {
    status: "success",
    message: t.twoFactor.enabled,
    backupCodes: backup.plain,
  };
}

// ============================================================
//  3. KAPAT
// ============================================================

export async function disableTotpAction(
  _prev: TwoFactorState,
  formData: FormData,
): Promise<TwoFactorState> {
  const { t } = await getI18n();
  const session = await requireSession();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // MADDE 12 — Kritik islem oncesi sifre tekrar sorulur.
  // Oturumu calan biri 2FA'yi kapatip korumayi kaldiramasin.
  const password = String(formData.get("password") ?? "");

  const rl = await checkRateLimit("twoFactor", `disable:${session.user.id}`);
  if (!rl.success) {
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { passwordHash: true, role: true },
  });

  if (!user) return { status: "error", message: t.errors.generic };

  // MADDE 3 — Admin icin 2FA ZORUNLU, kapatilamaz.
  if (user.role === "ADMIN" || user.role === "SUPER_ADMIN") {
    return {
      status: "error",
      message: t.twoFactor.adminCannotDisable,
    };
  }

  const passwordOk = await verifyPassword(password, user.passwordHash);

  if (!passwordOk) {
    await logSecurityEvent({
      type: "TWO_FACTOR_FAILED",
      userId: session.user.id,
      ipAddress: ip,
      userAgent,
      detail: "2FA kapatma denemesi: sifre hatali",
    });
    return { status: "error", message: t.twoFactor.wrongPassword };
  }

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      twoFactorEnabled: false,
      twoFactorSecret: null,
      twoFactorBackupCodes: [],
      twoFactorLastUsedStep: null,
    },
  });

  // 2FA korumasi kalkti — sifre/e-posta degisimindeki gibi
  // DIGER oturumlar kapatilir. Mevcut oturum acik kalir.
  await revokeAllUserSessions(session.user.id, session.sessionId);

  await logSecurityEvent({
    type: "PASSWORD_CHANGED",
    userId: session.user.id,
    ipAddress: ip,
    userAgent,
    detail: "Iki adimli dogrulama kapatildi, diger oturumlar kapatildi",
  });

  return { status: "success", message: t.twoFactor.disabled };
}

// ============================================================
//  3b. YEDEK KODLARI YENILE
//
//  Kullanici kodlarini tuketti veya kaybetti. Sifre (step-up
//  gorevi) sorulur; yeni 10 kod uretilir, eskiler DB'den silinir.
//  F-1 duzeltmesinden onceki (peppersiz) hash'ler de bu sekilde
//  yenilenmis olur.
// ============================================================

export async function regenerateBackupCodesAction(
  _prev: TwoFactorState,
  formData: FormData,
): Promise<TwoFactorState> {
  const { t } = await getI18n();
  const session = await requireSession();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const rl = await checkRateLimit("twoFactor", `regen:${session.user.id}`);
  if (!rl.success) {
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const password = String(formData.get("password") ?? "");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { passwordHash: true, twoFactorEnabled: true },
  });

  if (!user?.twoFactorEnabled) {
    return { status: "error", message: t.twoFactor.notEnabled };
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    await logSecurityEvent({
      type: "UNAUTHORIZED_ACCESS",
      userId: session.user.id,
      ipAddress: ip,
      userAgent,
      detail: "Yedek kod yenileme: sifre hatali",
    });
    return { status: "error", message: t.twoFactor.wrongPassword };
  }

  const backup = generateBackupCodes();

  await prisma.user.update({
    where: { id: session.user.id },
    data: { twoFactorBackupCodes: backup.hashed },
  });

  await logSecurityEvent({
    type: "PASSWORD_CHANGED",
    userId: session.user.id,
    ipAddress: ip,
    userAgent,
    detail: "Yedek kodlar yenilendi",
  });

  return {
    status: "success",
    message: t.twoFactor.backupRegenerated,
    backupCodes: backup.plain,
  };
}

// ============================================================
//  4. GIRIS 2. ADIMI
// ============================================================

export async function verifyTwoFactorLoginAction(
  _prev: TwoFactorState,
  formData: FormData,
): Promise<TwoFactorState> {
  const { t, href } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // Bekleyen oturumu oku. validateSession bunu REDDEDER;
  // yalnizca bu adim gorebilir.
  const token = await getSessionToken();
  const pending = await validatePendingSession(token);

  if (!pending) {
    return {
      status: "error",
      message: t.twoFactor.sessionExpired,
    };
  }

  const rl = await checkRateLimit("twoFactor", `login:${pending.user.id}`);
  if (!rl.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      userId: pending.user.id,
      ipAddress: ip,
      userAgent,
      detail: "2FA giris denemesi",
    });
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const code = String(formData.get("code") ?? "").trim();
  const backupCode = String(formData.get("backupCode") ?? "").trim();

  const user = await prisma.user.findUnique({
    where: { id: pending.user.id },
    select: {
      twoFactorSecret: true,
      twoFactorEnabled: true,
      twoFactorLastUsedStep: true,
      twoFactorBackupCodes: true,
      email: true,
    },
  });

  if (!user?.twoFactorEnabled || !user.twoFactorSecret) {
    return { status: "error", message: t.errors.generic };
  }

  let verified = false;

  if (backupCode) {
    // --- Yedek kod yolu ---
    const check = verifyBackupCode(backupCode, user.twoFactorBackupCodes);

    if (check.valid && check.usedHash) {
      // Tek kullanimlik + YARIS KORUMASI.
      // "has" kosulu: kod hala listede degilse (eszamanlı baska
      // istek kullandiysa) count 0 doner ve giris tamamlanmaz.
      const consumed = await prisma.user.updateMany({
        where: {
          id: pending.user.id,
          twoFactorBackupCodes: { has: check.usedHash },
        },
        data: {
          twoFactorBackupCodes: user.twoFactorBackupCodes.filter(
            (h) => h !== check.usedHash,
          ),
        },
      });
      verified = consumed.count > 0;
    }
  } else if (code) {
    // --- TOTP yolu ---
    const result = await verifyTotp(
      code,
      user.twoFactorSecret,
      user.twoFactorLastUsedStep,
    );

    if (result.valid) {
      // Replay koruması: kullanilan adimi kaydet.
      await prisma.user.update({
        where: { id: pending.user.id },
        data: { twoFactorLastUsedStep: result.usedStep },
      });
      verified = true;
    }
  }

  if (!verified) {
    await logSecurityEvent({
      type: "TWO_FACTOR_FAILED",
      userId: pending.user.id,
      email: user.email,
      ipAddress: ip,
      userAgent,
    });
    // Hangi yolun basarisiz oldugu belirtilmez — tek tip mesaj.
    return { status: "error", message: t.twoFactor.invalidCode };
  }

  // Oturumu tam yetkili hale getir ve cookie suresini uzat.
  const newExpiry = await promoteSession(pending.sessionId);
  const currentToken = await getSessionToken();
  if (currentToken) {
    await setSessionCookie(currentToken, newExpiry);
  }

  await clearRateLimit("twoFactor", `login:${pending.user.id}`);

  await logSecurityEvent({
    type: "LOGIN_SUCCESS",
    userId: pending.user.id,
    email: user.email,
    ipAddress: ip,
    userAgent,
    detail: backupCode ? "2FA: yedek kod" : "2FA: TOTP",
  });

  redirect(href("/hesabim"));
}

/**
 * Bekleyen 2FA adimindan vazgecip cikis yapar.
 * Bekleyen oturum sunucu tarafinda iptal edilir.
 */
export async function cancelTwoFactorAction(): Promise<void> {
  const { href } = await getI18n();
  const token = await getSessionToken();
  const pending = await validatePendingSession(token);

  if (pending) {
    await revokeSession(pending.sessionId);
  }

  await clearSessionCookie();
  redirect(href("/giris"));
}