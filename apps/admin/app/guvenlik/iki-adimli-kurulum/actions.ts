"use server";

import { prisma } from "@telif-eticaret/db";
import {
  generateTotpSecret,
  buildTotpUri,
  generateQrDataUrl,
  encryptSecret,
  verifyTotp,
  generateBackupCodes,
  getSession,
  requireAdmin,
  verifyPassword,
  getClientIp,
  getUserAgent,
  checkRateLimit,
  clearRateLimit,
  logSecurityEvent,
  logAuditEvent,
} from "@telif-eticaret/core";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  startAdminTotpSetup()          → { secret, uri, qrDataUrl }
//  confirmAdminTotpSetup(_, fd)   → name="code"
//                                   basarida backupCodes doner
//
//  NOT: Admin hesaplarinda 2FA KAPATILAMAZ (MADDE 3).
//  Bu yuzden bir "disable" action'i BILINCLI OLARAK YOKTUR.
//  Fonksiyonun hic var olmamasi, "var ama kontrol ediyor"
//  olmasindan guvenlidir.
// ============================================================

export type SetupState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string; backupCodes: string[] };

/**
 * Yalnizca admin rolundeki kullanicilar icin oturum dogrular.
 *
 * requireAdmin() KULLANILMIYOR: o fonksiyon 2FA kurulu
 * degilse hata firlatir, ama burasi tam olarak 2FA kurulum
 * ekrani. Rol kontrolunu kendimiz yapiyoruz.
 */
async function requireAdminForSetup() {
  const session = await getSession(true);

  if (!session) throw new Error("UNAUTHORIZED");

  if (session.user.role !== "ADMIN" && session.user.role !== "SUPER_ADMIN") {
    throw new Error("FORBIDDEN");
  }

  return session;
}

// ============================================================
//  1. KURULUMU BASLAT
// ============================================================

export async function startAdminTotpSetup(): Promise<
  | { ok: true; secret: string; uri: string; qrDataUrl: string | null }
  | { ok: false; message: string }
> {
  let session;
  try {
    session = await requireAdminForSetup();
  } catch {
    return { ok: false, message: "Oturum geçersiz." };
  }

  // Zaten kuruluysa yeniden kurulum YOK.
  // Oturumu ele geciren biri secret'i degistirip gercek
  // sahibi disarida birakamasin.
  if (session.user.twoFactorEnabled) {
    return { ok: false, message: "İki adımlı doğrulama zaten etkin." };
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

  /*
    MADDE 11 — QR SUNUCUDA uretilir.

    Harici bir QR servisi (api.qrserver.com gibi) kullanmak
    TOTP secret'ini o servise GONDERMEK demektir; secret
    QR icerigi olarak adres satirinda gecer.

    Secret'i ele geciren biri yonetici hesabinin 2FA
    kodlarini uretebilir — ikinci faktor anlamsizlasir.
  */
  const qrDataUrl = await generateQrDataUrl(uri);

  // Ham secret yalnizca bu yanitta doner. Loglanmaz,
  // hata mesajina konmaz, baska bir yere gonderilmez.
  return { ok: true, secret, uri, qrDataUrl };
}

// ============================================================
//  2. KURULUMU ONAYLA
// ============================================================

export async function confirmAdminTotpSetup(
  _prev: SetupState,
  formData: FormData,
): Promise<SetupState> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  let session;
  try {
    session = await requireAdminForSetup();
  } catch {
    return { status: "error", message: "Oturum geçersiz." };
  }

  const rl = await checkRateLimit("twoFactor", `adminsetup:${session.user.id}`);
  if (!rl.success) {
    return {
      status: "error",
      message: "Çok fazla deneme yapıldı. Lütfen bir süre sonra tekrar deneyin.",
    };
  }

  const code = String(formData.get("code") ?? "");

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      twoFactorSecret: true,
      twoFactorEnabled: true,
      twoFactorLastUsedStep: true,
      email: true,
    },
  });

  if (!user?.twoFactorSecret || user.twoFactorEnabled) {
    return {
      status: "error",
      message: "Kurulum başlatılmamış. Lütfen baştan deneyin.",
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
      email: user.email,
      ipAddress: ip,
      userAgent,
      detail: "Admin 2FA kurulum dogrulamasi basarisiz",
    });
    return { status: "error", message: "Kod doğrulanamadı. Tekrar deneyin." };
  }

  const backup = generateBackupCodes();

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      twoFactorEnabled: true,
      twoFactorLastUsedStep: result.usedStep,
      twoFactorBackupCodes: backup.hashed, // yalnizca hash'ler
    },
  });

  await clearRateLimit("twoFactor", `adminsetup:${session.user.id}`);

  // MADDE 5.1 — Yonetici hesabindaki guvenlik degisikligi
  // audit log'a yazilir.
  await logAuditEvent({
    actorId: session.user.id,
    action: "ADMIN_2FA_ENABLED",
    entityType: "User",
    entityId: session.user.id,
    newValue: { twoFactorEnabled: true },
    ipAddress: ip,
    userAgent,
  });

  // Ham yedek kodlar SADECE BURADA doner, bir daha gosterilmez.
  return {
    status: "success",
    message:
      "İki adımlı doğrulama etkinleştirildi. Yedek kodlarınızı güvenli bir yere kaydedin.",
    backupCodes: backup.plain,
  };
}

// ============================================================
//  3. YEDEK KODLARI YENILE
//
//  Admin 2FA'yi KAPATAMAZ; kodlar tukenirse veya kaybolursa
//  tek cikis budur. Sifre (step-up gorevi) sorulur.
// ============================================================

export async function regenerateAdminBackupCodes(
  _prev: SetupState,
  formData: FormData,
): Promise<SetupState> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const admin = await requireAdmin();

  const rl = await checkRateLimit("twoFactor", `adminregen:${admin.user.id}`);
  if (!rl.success) {
    return {
      status: "error",
      message: "Çok fazla deneme yapıldı. Lütfen bir süre sonra tekrar deneyin.",
    };
  }

  const password = String(formData.get("password") ?? "");

  const user = await prisma.user.findUnique({
    where: { id: admin.user.id },
    select: { passwordHash: true, twoFactorEnabled: true, email: true },
  });

  if (!user?.twoFactorEnabled) {
    return { status: "error", message: "İki adımlı doğrulama etkin değil." };
  }

  if (!(await verifyPassword(password, user.passwordHash))) {
    await logSecurityEvent({
      type: "UNAUTHORIZED_ACCESS",
      userId: admin.user.id,
      email: user.email,
      ipAddress: ip,
      userAgent,
      detail: "Admin yedek kod yenileme: sifre hatali",
    });
    return { status: "error", message: "Şifreniz hatalı." };
  }

  const backup = generateBackupCodes();

  await prisma.user.update({
    where: { id: admin.user.id },
    data: { twoFactorBackupCodes: backup.hashed },
  });

  await logAuditEvent({
    actorId: admin.user.id,
    action: "ADMIN_2FA_ENABLED",
    entityType: "User",
    entityId: admin.user.id,
    newValue: { backupCodesRegenerated: true },
    ipAddress: ip,
    userAgent,
  });

  await logSecurityEvent({
    type: "PASSWORD_CHANGED",
    userId: admin.user.id,
    email: user.email,
    ipAddress: ip,
    userAgent,
    detail: "Admin yedek kodlari yenilendi",
  });

  return {
    status: "success",
    message:
      "Yeni yedek kodlarınız hazır. Güvenli bir yere kaydedin — eski kodlar artık geçersiz.",
    backupCodes: backup.plain,
  };
}