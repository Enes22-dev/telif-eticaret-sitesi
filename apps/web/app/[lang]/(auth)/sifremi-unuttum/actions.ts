"use server";

import { prisma } from "@telif-eticaret/db";
import {
  passwordResetRequestSchema,
  passwordResetSchema,
  hashPassword,
  generateToken,
  hashToken,
  expiresAt,
  PASSWORD_RESET_TTL_MS,
  revokeAllUserSessions,
  getClientIp,
  getUserAgent,
  checkRateLimit,
  verifyTurnstile,
  logSecurityEvent,
  sendEmail,
  passwordResetTemplate,
  passwordChangedTemplate,
} from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";
import { translateFieldErrors } from "@/i18n/validation";

// ============================================================
//  ARAYUZ SOZLESMESI (tasarim buraya baglanir)
//
//  --- 1. TALEP FORMU  →  requestPasswordResetAction ---
//  Alanlar:
//    name="email"                 (zorunlu)
//    name="cf-turnstile-response" (Turnstile widget otomatik doldurur)
//  Donen durumlar:
//    "success" → mesaj goster, formu gizle
//    "error"   → mesaj goster, form acik kalsin
//
//  --- 2. YENILEME FORMU  →  resetPasswordAction ---
//  Alanlar:
//    name="token"           (URL'den gelir, hidden input)
//    name="password"        (zorunlu)
//    name="passwordConfirm" (zorunlu, istemcide de kontrol edilebilir)
//  Donen durumlar:
//    "success" → giris sayfasina yonlendir
//    "error"   → mesaj goster; fieldErrors.password varsa alan altinda
// ============================================================

export type ResetState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[]>;
    }
  | { status: "success"; message: string };

// ============================================================
//  1. SIFIRLAMA TALEBI
// ============================================================

export async function requestPasswordResetAction(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const { t, locale } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // MADDE 3 — Enumeration koruması.
  // Adres kayitli olsun olmasin AYNI mesaj doner. Bu uc bir
  // "hangi e-postalar musteridir" sorgulama araci olamaz.
  const genericSuccess: ResetState = {
    status: "success",
    message: t.auth.resetSent,
  };

  // --- Rate limit: IP basina ---
  const rlIp = await checkRateLimit("passwordReset", ip);
  if (!rlIp.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      ipAddress: ip,
      userAgent,
      detail: "password-reset-request",
    });
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const parsed = passwordResetRequestSchema.safeParse({
    email: formData.get("email"),
    turnstileToken: formData.get("cf-turnstile-response"),
  });

  // Gecersiz girdide bile generic yanit: "bu adres formati yanlis"
  // demek bile bilgi verir.
  if (!parsed.success) return genericSuccess;

  const { email, turnstileToken } = parsed.data;

  const captchaOk = await verifyTurnstile(turnstileToken, ip);
  if (!captchaOk) {
    return {
      status: "error",
      message: t.auth.captchaFailed,
    };
  }

  // --- Rate limit: ADRES basina ---
  // IP limiti yetmez; saldirgan IP degistirip ayni adrese
  // yenileme maili yagdirabilir (mail bombardimani).
  const rlEmail = await checkRateLimit("passwordReset", `email:${email}`);
  if (!rlEmail.success) return genericSuccess;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        emailVerified: true,
        isSuspended: true,
        isAnonymized: true,
      },
    });

    // Kullanici yok, askida, anonimlestirilmis veya e-postasi
    // dogrulanmamissa: sessizce cik, generic yanit don.
    if (!user || user.isSuspended || user.isAnonymized || !user.emailVerified) {
      return genericSuccess;
    }

    await logSecurityEvent({
      type: "PASSWORD_RESET_REQUESTED",
      userId: user.id,
      email: user.email,
      ipAddress: ip,
      userAgent,
    });

    // Onceki sifirlama token'larini yak.
    // Ayni anda birden fazla gecerli baglanti dolasmasin:
    // eski bir mail ele gecerse hala calisiyor olurdu.
    await prisma.verificationToken.updateMany({
      where: { userId: user.id, purpose: "PASSWORD_RESET", usedAt: null },
      data: { usedAt: new Date() },
    });

    const token = generateToken();

    await prisma.verificationToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token), // ham token DB'de YOK
        purpose: "PASSWORD_RESET",
        expiresAt: expiresAt(PASSWORD_RESET_TTL_MS), // 1 saat
      },
    });

    await sendEmail(passwordResetTemplate(user.email, user.fullName, token, locale));

    return genericSuccess;
  } catch (error) {
    // Hata durumunda bile generic yanit: bir adres icin hata
    // alip digeri icin almamak, varligi ele verir.
    console.error("[password-reset-request] Hata:", error);
    return genericSuccess;
  }
}

// ============================================================
//  2. YENI SIFREYI BELIRLE
// ============================================================

export async function resetPasswordAction(
  _prev: ResetState,
  formData: FormData,
): Promise<ResetState> {
  const { t, locale } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const rl = await checkRateLimit("passwordReset", `use:${ip}`);
  if (!rl.success) {
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const password = formData.get("password");
  const passwordConfirm = formData.get("passwordConfirm");

  if (password !== passwordConfirm) {
    return {
      status: "error",
      message: t.auth.passwordsMismatch,
      fieldErrors: { passwordConfirm: [t.auth.passwordsMismatch] },
    };
  }

  const parsed = passwordResetSchema.safeParse({
    token: formData.get("token"),
    password,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: t.errors.checkForm,
      fieldErrors: translateFieldErrors(
        parsed.error.flatten().fieldErrors as Record<string, string[]>,
        t,
      ),
    };
  }

  // Token gecersiz/suresi dolmus/kullanilmis — hepsinde AYNI mesaj.
  const invalidToken: ResetState = {
    status: "error",
    message: t.auth.resetLinkExpired,
  };

  try {
    const record = await prisma.verificationToken.findUnique({
      where: { tokenHash: hashToken(parsed.data.token) },
      select: {
        id: true,
        userId: true,
        purpose: true,
        expiresAt: true,
        usedAt: true,
        user: {
          select: {
            email: true,
            fullName: true,
            isSuspended: true,
            isAnonymized: true,
          },
        },
      },
    });

    if (!record) return invalidToken;
    if (record.purpose !== "PASSWORD_RESET") return invalidToken;
    if (record.usedAt) return invalidToken;
    if (record.expiresAt < new Date()) return invalidToken;
    if (record.user.isSuspended || record.user.isAnonymized) {
      return invalidToken;
    }

    const passwordHash = await hashPassword(parsed.data.password);

    // Uc islem TEK transaction icinde. Biri basarisiz olursa
    // hicbiri uygulanmaz. Ornegin sifre degisip token yanmazsa,
    // ayni baglantiyla tekrar sifre degistirilebilirdi.
    await prisma.$transaction([
      prisma.verificationToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: record.userId },
        data: {
          passwordHash,
          // Kilit ve sayaci temizle: sifresini yenileyen kullanici
          // eski basarisiz denemeler yuzunden kilitli kalmasin.
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      }),
      // Diger sifirlama token'larini da yak.
      prisma.verificationToken.updateMany({
        where: {
          userId: record.userId,
          purpose: "PASSWORD_RESET",
          usedAt: null,
        },
        data: { usedAt: new Date() },
      }),
    ]);

    // MADDE 12 — Sifre degisti, TUM oturumlar kapatilir.
    // Sifreyi calan saldirgan hala oturumdaysa disari atilir.
    // Bu adim olmadan sifre yenilemek hesabi geri kazandirmaz.
    await revokeAllUserSessions(record.userId);

    await logSecurityEvent({
      type: "PASSWORD_CHANGED",
      userId: record.userId,
      email: record.user.email,
      ipAddress: ip,
      userAgent,
      detail: "Sifre sifirlama ile degistirildi",
    });

    // Bilgilendirme maili — kullanici islemi kendi yapmadiysa
    // durumdan haberdar olur. critical degil: mail gitmese de
    // sifre degisikligi gecerlidir.
    await sendEmail(
      passwordChangedTemplate(record.user.email, record.user.fullName, locale),
    );

    // NOT: Kullaniciyi OTOMATIK GIRIS YAPTIRMIYORUZ.
    // Baglantiyi ele geciren biri (ornegin paylasilan cihazda
    // acik kalan e-posta) dogrudan oturum kazanmasin.
    return {
      status: "success",
      message: t.auth.passwordUpdated,
    };
  } catch (error) {
    console.error("[password-reset] Hata:", error);
    return {
      status: "error",
      message: t.errors.genericLater,
    };
  }
}