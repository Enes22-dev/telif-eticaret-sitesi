"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  // dogrulama
  changePasswordSchema,
  emailSchema,
  // sifre
  hashPassword,
  verifyPassword,
  // oturum
  requireSession,
  revokeAllUserSessions,
  revokeOwnSession,
  listActiveSessions,
  // step-up
  verifyStepUp,
  requireStepUp,
  consumeStepUp,
  StepUpRequiredError,
  // token
  generateToken,
  hashToken,
  expiresAt,
  EMAIL_CHANGE_TTL_MS,
  // istek baglami
  getClientIp,
  getUserAgent,
  // guvenlik
  checkRateLimit,
  logSecurityEvent,
  // e-posta
  sendEmail,
  emailVerificationTemplate,
  passwordChangedTemplate,
  emailChangedAlertTemplate,
} from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";

// ============================================================
//  ARAYUZ SOZLESMESI (tasarim buraya baglanir)
//
//  --- stepUpAction ---            name="password"
//  --- changePasswordAction ---    name="currentPassword"
//                                  name="newPassword"
//                                  name="revokeOtherSessions" (checkbox)
//  --- revokeSessionAction ---     name="sessionId"
//  --- revokeAllOtherSessionsAction --- parametresiz
//  --- requestEmailChangeAction ---name="newEmail"
//      (once stepUpAction cagrilmis olmali)
//  --- getActiveSessions ---       okuma; sayfa yuklenirken cagrilir
// ============================================================

export type SecurityState =
  | { status: "idle" }
  | { status: "error"; message: string; needsStepUp?: boolean }
  | { status: "success"; message: string };


// ============================================================
//  STEP-UP DOGRULAMA
// ============================================================

export async function stepUpAction(
  _prev: SecurityState,
  formData: FormData,
): Promise<SecurityState> {
  const { t } = await getI18n();
  const session = await requireSession();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // Sifre tahminine karsi hiz siniri. Oturum ele gecirilmis
  // olabilir; sifreyi kaba kuvvetle bulmasina izin vermeyiz.
  const rl = await checkRateLimit("login", `stepup:${session.user.id}`);
  if (!rl.success) {
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const password = String(formData.get("password") ?? "");

  const ok = await verifyStepUp(session.sessionId, session.user.id, password);

  if (!ok) {
    await logSecurityEvent({
      type: "UNAUTHORIZED_ACCESS",
      userId: session.user.id,
      ipAddress: ip,
      userAgent,
      detail: "Step-up dogrulamasi basarisiz",
    });
    return { status: "error", message: t.twoFactor.wrongPassword };
  }

  return { status: "success", message: t.securityMsg.verified };
}

// ============================================================
//  SIFRE DEGISTIRME
// ============================================================

export async function changePasswordAction(
  _prev: SecurityState,
  formData: FormData,
): Promise<SecurityState> {
  const { t, locale } = await getI18n();
  const session = await requireSession();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const rl = await checkRateLimit("login", `pwchange:${session.user.id}`);
  if (!rl.success) {
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    revokeOtherSessions: formData.get("revokeOtherSessions") !== "off",
  });

  if (!parsed.success) {
    return { status: "error", message: t.errors.checkForm };
  }

  const { currentPassword, newPassword, revokeOtherSessions } = parsed.data;

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { passwordHash: true, email: true, fullName: true },
    });

    if (!user) return { status: "error", message: t.errors.genericLater };

    // Mevcut sifre zaten step-up gorevi goruyor; ayrica
    // requireStepUp cagirmiyoruz.
    const ok = await verifyPassword(currentPassword, user.passwordHash);

    if (!ok) {
      await logSecurityEvent({
        type: "UNAUTHORIZED_ACCESS",
        userId: session.user.id,
        ipAddress: ip,
        userAgent,
        detail: "Sifre degistirme: mevcut sifre hatali",
      });
      return { status: "error", message: t.securityMsg.currentPasswordWrong };
    }

    // Ayni sifreyi tekrar koymanin bir anlami yok; kullaniciyi
    // "degistirdim" yanilgisina dusurmeyelim.
    const same = await verifyPassword(newPassword, user.passwordHash);
    if (same) {
      return {
        status: "error",
        message: t.securityMsg.samePassword,
      };
    }

    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        passwordHash: await hashPassword(newPassword),
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    // MADDE 12 — Sifre degisti, DIGER oturumlar kapatilir.
    // Mevcut oturum acik kalir; kullanici kendi kendini
    // disari atmis olmaz.
    let revokedCount = 0;
    if (revokeOtherSessions) {
      revokedCount = await revokeAllUserSessions(
        session.user.id,
        session.sessionId,
      );
    }

    await logSecurityEvent({
      type: "PASSWORD_CHANGED",
      userId: session.user.id,
      email: user.email,
      ipAddress: ip,
      userAgent,
      detail: `Diger oturumlar: ${revokedCount}`,
    });

    // Bilgilendirme maili — islemi kullanici yapmadiysa
    // durumdan haberdar olur.
    await sendEmail(passwordChangedTemplate(user.email, user.fullName, locale));

    revalidatePath("/[lang]/hesabim/guvenlik", "page");

    return { status: "success", message: t.securityMsg.passwordUpdated };
  } catch (error) {
    console.error("[change-password] Hata:", error);
    return { status: "error", message: t.errors.genericLater };
  }
}

// ============================================================
//  OTURUM YONETIMI (Madde 12)
// ============================================================

/** Sayfa yuklenirken cagrilir. Hassas alan DONMEZ. */
export async function getActiveSessions() {
  const session = await requireSession();
  const sessions = await listActiveSessions(session.user.id);

  return sessions.map((s) => ({
    ...s,
    isCurrent: s.id === session.sessionId,
  }));
}

export async function revokeSessionAction(
  _prev: SecurityState,
  formData: FormData,
): Promise<SecurityState> {
  const { t } = await getI18n();
  const session = await requireSession();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const sessionId = String(formData.get("sessionId") ?? "");
  if (!sessionId) return { status: "error", message: t.errors.genericLater };

  // MADDE 1.3 — IDOR: revokeOwnSession sorguya userId filtresi
  // koyar. Baskasinin oturum kimligini gonderse bile kapatamaz.
  const done = await revokeOwnSession(session.user.id, sessionId);

  if (!done) {
    // Bulunamadi mi yoksa baskasina mi ait — ayirt etmiyoruz.
    return { status: "error", message: t.securityMsg.sessionNotFound };
  }

  await logSecurityEvent({
    type: "UNAUTHORIZED_ACCESS",
    userId: session.user.id,
    ipAddress: ip,
    userAgent,
    detail: "Oturum uzaktan kapatildi",
  });

  revalidatePath("/[lang]/hesabim/guvenlik", "page");
  return { status: "success", message: t.securityMsg.sessionRevoked };
}

export async function revokeAllOtherSessionsAction(): Promise<SecurityState> {
  const { t } = await getI18n();
  const session = await requireSession();

  const count = await revokeAllUserSessions(session.user.id, session.sessionId);

  revalidatePath("/[lang]/hesabim/guvenlik", "page");
  return {
    status: "success",
    message: t.securityMsg.sessionsRevoked(count),
  };
}

// ============================================================
//  E-POSTA DEGISTIRME (Madde 15.3)
// ============================================================

const newEmailSchema = z.object({ newEmail: emailSchema });

export async function requestEmailChangeAction(
  _prev: SecurityState,
  formData: FormData,
): Promise<SecurityState> {
  const { t, locale } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // MADDE 15.3 — Step-up ZORUNLU.
  // Oturumu calan biri e-postayi degistirip hesabi kalici
  // olarak ele gecirmesin.
  let stepUp: { sessionId: string; userId: string };
  try {
    stepUp = await requireStepUp();
  } catch (error) {
    if (error instanceof StepUpRequiredError) {
      return { status: "error", message: error.message, needsStepUp: true };
    }
    throw error;
  }

  const rl = await checkRateLimit("emailVerify", `change:${stepUp.userId}`);
  if (!rl.success) {
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const parsed = newEmailSchema.safeParse({
    newEmail: formData.get("newEmail"),
  });

  if (!parsed.success) {
    return { status: "error", message: t.validation.emailInvalid };
  }

  const { newEmail } = parsed.data;

  // Tum cikislarda ayni mesaj: adres baskasinda kayitli mi
  // sorusu bu ucten cevaplanamaz (MADDE 3).
  const genericSuccess: SecurityState = {
    status: "success",
    message: t.securityMsg.emailChangeSent,
  };

  try {
    const user = await prisma.user.findUnique({
      where: { id: stepUp.userId },
      select: { email: true, fullName: true },
    });

    if (!user) return { status: "error", message: t.errors.genericLater };

    if (user.email === newEmail) {
      return {
        status: "error",
        message: t.securityMsg.sameEmail,
      };
    }

    // Adres baska bir hesapta kullaniliyorsa sessizce cikiyoruz.
    // "Kullaniliyor" demek, hangi adreslerin kayitli oldugunu
    // ogrenmek icin bir kanal acardi.
    const taken = await prisma.user.findUnique({
      where: { email: newEmail },
      select: { id: true },
    });
    if (taken) return genericSuccess;

    // Onceki bekleyen talepleri gecersiz kil.
    await prisma.emailChangeRequest.updateMany({
      where: { userId: stepUp.userId, confirmedAt: null },
      data: { expiresAt: new Date() },
    });

    const token = generateToken();

    await prisma.emailChangeRequest.create({
      data: {
        userId: stepUp.userId,
        oldEmail: user.email,
        newEmail,
        tokenHash: hashToken(token), // ham token DB'de YOK
        expiresAt: expiresAt(EMAIL_CHANGE_TTL_MS),
      },
    });

    // Dogrulama YENI adrese gider: adresin gercekten
    // kullanicinin kontrolunde oldugu kanitlanmali.
    const mail = await sendEmail(
      emailVerificationTemplate(newEmail, user.fullName, token, locale, "change"),
    );

    if (!mail.sent) {
      // Mail gitmediyse step-up'i TUKETME — kullanici sifresini
      // yeniden girmeden tekrar deneyebilsin. Talep kaydi
      // ortada kaldi ama zararsiz (bir sonraki denemede
      // gecersiz kilinacak).
      return {
        status: "error",
        message: t.auth.mailUnavailable,
      };
    }

    // Step-up tuketilir: tek dogrulamayla arka arkaya
    // birden fazla kritik islem yapilamaz.
    await consumeStepUp(stepUp.sessionId);

    await logSecurityEvent({
      type: "EMAIL_CHANGED",
      userId: stepUp.userId,
      email: user.email,
      ipAddress: ip,
      userAgent,
      detail: "E-posta degisikligi talep edildi",
    });

    return genericSuccess;
  } catch (error) {
    console.error("[email-change-request] Hata:", error);
    return { status: "error", message: t.errors.genericLater };
  }
}

/**
 * Yeni adrese giden baglantiya tiklandiginda calisir.
 *
 * Oturum GEREKTIRMEZ: kullanici baglantiya baska bir
 * cihazdan tiklayabilir. Guvenlik token'in kendisinden gelir.
 */
export async function confirmEmailChangeAction(
  rawToken: string,
): Promise<SecurityState> {
  const { t, locale } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  if (!rawToken || rawToken.length > 200) {
    return { status: "error", message: t.auth.invalidVerifyLink };
  }

  const rl = await checkRateLimit("emailVerify", `confirm:${ip}`);
  if (!rl.success) {
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const invalid: SecurityState = {
    status: "error",
    message: t.securityMsg.linkExpired,
  };

  try {
    const request = await prisma.emailChangeRequest.findUnique({
      where: { tokenHash: hashToken(rawToken) },
      select: {
        id: true,
        userId: true,
        oldEmail: true,
        newEmail: true,
        expiresAt: true,
        confirmedAt: true,
        user: { select: { fullName: true, isSuspended: true } },
      },
    });

    if (!request) return invalid;
    if (request.confirmedAt) return invalid;
    if (request.expiresAt < new Date()) return invalid;
    if (request.user.isSuspended) return invalid;

    // Talep olusturulduktan sonra baskasi ayni adresi almis
    // olabilir; son anda tekrar kontrol ediyoruz.
    const taken = await prisma.user.findUnique({
      where: { email: request.newEmail },
      select: { id: true },
    });
    if (taken) return invalid;

    // Uc islem tek transaction: talebi kapat, adresi degistir,
    // e-posta dogrulamasini sifirla.
    await prisma.$transaction([
      prisma.emailChangeRequest.update({
        where: { id: request.id },
        data: { confirmedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: request.userId },
        data: {
          email: request.newEmail,
          // Yeni adres bu baglantiyla zaten dogrulandi.
          emailVerified: new Date(),
        },
      }),
    ]);

    // MADDE 15.3 — TUM oturumlar kapatilir.
    // Degisikligi saldirgan yaptiysa oturumu da gider.
    await revokeAllUserSessions(request.userId);

    // ESKI adrese uyari: sahibi durumdan haberdar olsun.
    // critical degil — mail gitmese de degisiklik gecerlidir.
    await sendEmail(
      emailChangedAlertTemplate(
        request.oldEmail,
        request.user.fullName,
        request.newEmail,
        locale,
      ),
    );

    await logSecurityEvent({
      type: "EMAIL_CHANGED",
      userId: request.userId,
      email: request.newEmail,
      ipAddress: ip,
      userAgent,
      detail: "E-posta degisikligi onaylandi, oturumlar kapatildi",
    });

    return {
      status: "success",
      message: t.securityMsg.emailUpdated,
    };
  } catch (error) {
    console.error("[email-change-confirm] Hata:", error);
    return { status: "error", message: t.errors.genericLater };
  }
}