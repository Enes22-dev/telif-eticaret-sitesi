"use server";

import { redirect } from "next/navigation";
import { prisma } from "@telif-eticaret/db";
import {
  loginSchema,
  verifyPassword,
  fakePasswordCheck,
  createSession,
  revokeSession,
  validatePendingSession,
  promoteSession,
  setSessionCookie,
  clearSessionCookie,
  getSessionToken,
  getSession,
  getClientIp,
  getUserAgent,
  checkRateLimit,
  clearRateLimit,
  verifyTurnstile,
  logSecurityEvent,
  evaluateLock,
  recordFailedLogin,
  clearFailedLogins,
  formatLockRemaining,
  verifyTotp,
  verifyBackupCode,
} from "@telif-eticaret/core";

// ============================================================
//  ARAYUZ SOZLESMESI (tasarim buraya baglanir)
//
//  --- adminLoginAction ---
//    name="email", name="password", name="cf-turnstile-response"
//    "Beni hatirla" YOKTUR (Madde 8 — yonetim oturumu kisa yasar)
//    Yonlendirme:
//      2FA kurulu     → /iki-adimli
//      2FA kurulu degil → /guvenlik/iki-adimli-kurulum
//
//  --- adminVerifyTwoFactorAction ---
//    name="code" veya name="backupCode"
//
//  --- adminLogoutAction ---  parametresiz
// ============================================================

export type AdminAuthState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

/**
 * MADDE 3 — Tek tip mesaj.
 *
 * Admin panelinde bu daha da onemli: "yetkiniz yok" demek,
 * saldirgana "sifre dogruydu, sadece admin degilsin" bilgisini
 * verir ve hangi hesaplarin yonetici oldugunu ogretir.
 * Sifre yanlis da olsa, kullanici admin degil de olsa AYNI metin.
 */
const INVALID = "Giris bilgileri hatali.";
const GENERIC_ERROR = "Islem tamamlanamadi.";

// ============================================================
//  GIRIS
// ============================================================

export async function adminLoginAction(
  _prev: AdminAuthState,
  formData: FormData,
): Promise<AdminAuthState> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // Admin ucuna daha SIKI limit: ayri anahtar kullaniyoruz,
  // musteri tarafindaki giris denemeleriyle karismasin.
  const rl = await checkRateLimit("login", `admin:${ip}`);
  if (!rl.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      ipAddress: ip,
      userAgent,
      detail: "admin-login",
    });
    return {
      status: "error",
      message: "Cok fazla deneme yapildi. Lutfen bir sure sonra tekrar deneyin.",
    };
  }

  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    turnstileToken: formData.get("cf-turnstile-response"),
    rememberMe: false, // MADDE 8 — admin oturumunda gecersiz
  });

  if (!parsed.success) return { status: "error", message: INVALID };

  const { email, password, turnstileToken } = parsed.data;

  const captchaOk = await verifyTurnstile(turnstileToken, ip);
  if (!captchaOk) {
    return {
      status: "error",
      message: "Dogrulama basarisiz. Lutfen tekrar deneyin.",
    };
  }

  let redirectTo = "/";

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        passwordHash: true,
        role: true,
        emailVerified: true,
        isSuspended: true,
        isAnonymized: true,
        lockedUntil: true,
        twoFactorEnabled: true,
      },
    });

    // Kullanici yok → sahte bcrypt (timing attack koruması).
    if (!user || user.isAnonymized) {
      await fakePasswordCheck(password);
      await logSecurityEvent({
        type: "LOGIN_FAILED",
        email,
        ipAddress: ip,
        userAgent,
        detail: "Admin giris: kullanici bulunamadi",
      });
      return { status: "error", message: INVALID };
    }

    const lock = evaluateLock(user.lockedUntil);
    if (lock.locked) {
      await logSecurityEvent({
        type: "ACCOUNT_LOCKED",
        userId: user.id,
        email,
        ipAddress: ip,
        userAgent,
        detail: "Admin giris: kilitli hesap",
      });
      return {
        status: "error",
        message: `Cok fazla basarisiz deneme yapildi. Lutfen ${formatLockRemaining(lock.remainingMs)} sonra tekrar deneyin.`,
      };
    }

    const passwordOk = await verifyPassword(password, user.passwordHash);

    if (!passwordOk) {
      const newLock = await recordFailedLogin(user.id);
      await logSecurityEvent({
        type: newLock.locked ? "ACCOUNT_LOCKED" : "LOGIN_FAILED",
        userId: user.id,
        email,
        ipAddress: ip,
        userAgent,
        detail: "Admin giris: hatali sifre",
      });

      if (newLock.locked) {
        return {
          status: "error",
          message: `Cok fazla basarisiz deneme yapildi. Lutfen ${formatLockRemaining(newLock.remainingMs)} sonra tekrar deneyin.`,
        };
      }
      return { status: "error", message: INVALID };
    }

    // --- ROL KONTROLU ---
    // MADDE 8 / 10: rol DB'den okunur, cookie'den degil.
    // Sifre dogru olsa bile normal kullanici admin panele giremez.
    if (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN") {
      // Bu ONEMLI bir olaydir: birisi dogru sifreyle yonetim
      // paneline girmeye calisti. Mutlaka loglanir.
      await logSecurityEvent({
        type: "UNAUTHORIZED_ACCESS",
        userId: user.id,
        email,
        ipAddress: ip,
        userAgent,
        detail: "Yetkisiz kullanici admin panele giris denedi",
      });
      // Ayni tek tip mesaj: "yetkiniz yok" DEMIYORUZ.
      return { status: "error", message: INVALID };
    }

    if (user.isSuspended) {
      await logSecurityEvent({
        type: "UNAUTHORIZED_ACCESS",
        userId: user.id,
        email,
        ipAddress: ip,
        userAgent,
        detail: "Askiya alinmis admin hesabi",
      });
      return { status: "error", message: INVALID };
    }

    if (!user.emailVerified) {
      return { status: "error", message: INVALID };
    }

    await clearFailedLogins(user.id);
    await clearRateLimit("login", `admin:${ip}`);

    // --- OTURUM ---
    // 2FA kuruluysa oturum BEKLEYEN olusturulur.
    // Kurulu degilse tam oturum verilir ama requireAdmin()
    // TwoFactorRequiredError firlatir; kullanici yalnizca
    // kurulum ekranina erisebilir.
    const { token, expiresAt: sessionExpiry } = await createSession({
      userId: user.id,
      ipAddress: ip,
      userAgent,
      isAdminSession: true,
      pendingTwoFactor: user.twoFactorEnabled,
    });

    await setSessionCookie(token, sessionExpiry, true);

    await logSecurityEvent({
      type: "LOGIN_SUCCESS",
      userId: user.id,
      email,
      ipAddress: ip,
      userAgent,
      detail: user.twoFactorEnabled
        ? "Admin: sifre dogrulandi, 2FA bekleniyor"
        : "Admin: 2FA kurulumu gerekiyor",
    });

    redirectTo = user.twoFactorEnabled
      ? "/iki-adimli"
      : "/guvenlik/iki-adimli-kurulum";
  } catch (error) {
    console.error("[admin-login] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }

  redirect(redirectTo);
}

// ============================================================
//  2FA DOGRULAMA
// ============================================================

export async function adminVerifyTwoFactorAction(
  _prev: AdminAuthState,
  formData: FormData,
): Promise<AdminAuthState> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const token = await getSessionToken(true);
  const pending = await validatePendingSession(token);

  if (!pending) {
    return {
      status: "error",
      message: "Oturum suresi doldu. Lutfen tekrar giris yapin.",
    };
  }

  const rl = await checkRateLimit("twoFactor", `admin:${pending.user.id}`);
  if (!rl.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      userId: pending.user.id,
      ipAddress: ip,
      userAgent,
      detail: "admin-2fa",
    });
    return {
      status: "error",
      message: "Cok fazla deneme yapildi. Lutfen bir sure sonra tekrar deneyin.",
    };
  }

  const code = String(formData.get("code") ?? "").trim();
  const backupCode = String(formData.get("backupCode") ?? "").trim();

  const user = await prisma.user.findUnique({
    where: { id: pending.user.id },
    select: {
      email: true,
      role: true,
      twoFactorSecret: true,
      twoFactorEnabled: true,
      twoFactorLastUsedStep: true,
      twoFactorBackupCodes: true,
    },
  });

  // Rol bekleyen oturum sirasinda degismis olabilir
  // (super admin yetkiyi geri almis olabilir).
  if (
    !user?.twoFactorEnabled ||
    !user.twoFactorSecret ||
    (user.role !== "ADMIN" && user.role !== "SUPER_ADMIN")
  ) {
    return { status: "error", message: GENERIC_ERROR };
  }

  let verified = false;

  if (backupCode) {
    const check = verifyBackupCode(backupCode, user.twoFactorBackupCodes);
    if (check.valid && check.usedHash) {
      // Tek kullanimlik + yaris korumasi ("has" kosulu).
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
    const result = await verifyTotp(
      code,
      user.twoFactorSecret,
      user.twoFactorLastUsedStep,
    );
    if (result.valid) {
      // Replay koruması.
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
      detail: "Admin 2FA dogrulamasi basarisiz",
    });
    return { status: "error", message: "Kod dogrulanamadi. Tekrar deneyin." };
  }

  const newExpiry = await promoteSession(pending.sessionId, {
    isAdminSession: true,
  });

  const currentToken = await getSessionToken(true);
  if (currentToken) {
    await setSessionCookie(currentToken, newExpiry, true);
  }

  await clearRateLimit("twoFactor", `admin:${pending.user.id}`);

  await logSecurityEvent({
    type: "LOGIN_SUCCESS",
    userId: pending.user.id,
    email: user.email,
    ipAddress: ip,
    userAgent,
    detail: backupCode ? "Admin 2FA: yedek kod" : "Admin 2FA: TOTP",
  });

  redirect("/");
}

// ============================================================
//  CIKIS
// ============================================================

export async function adminLogoutAction(): Promise<void> {
  const session = await getSession(true);

  if (session) {
    await revokeSession(session.sessionId);
    await logSecurityEvent({
      type: "LOGIN_SUCCESS",
      userId: session.user.id,
      ipAddress: await getClientIp(),
      userAgent: await getUserAgent(),
      detail: "Admin cikis yapti",
    });
  }

  await clearSessionCookie(true);
  redirect("/giris");
}

/** Bekleyen 2FA adimindan vazgecer. */
export async function adminCancelTwoFactorAction(): Promise<void> {
  const token = await getSessionToken(true);
  const pending = await validatePendingSession(token);

  if (pending) await revokeSession(pending.sessionId);

  await clearSessionCookie(true);
  redirect("/giris");
}