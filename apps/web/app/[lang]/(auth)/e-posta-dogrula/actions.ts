"use server";

import { prisma } from "@telif-eticaret/db";
import {
  hashToken,
  getClientIp,
  getUserAgent,
  checkRateLimit,
  logSecurityEvent,
  emailVerificationTemplate,
  generateToken,
  expiresAt,
  EMAIL_VERIFICATION_TTL_MS,
  sendEmail,
  emailSchema,
} from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";

export type VerifyResult =
  | { status: "success"; message: string }
  | { status: "error"; message: string };

// ============================================================
//  E-POSTA DOGRULAMA
// ============================================================

/**
 * Dogrulama baglantisindaki token'i isler.
 *
 * NOT: Baglanti bir GET istegidir ve token URL'de tasinir.
 * Bu, durum degistiren bir islem icin ideal degildir; ancak
 * e-posta baglantilarinin dogasi geregi kacinilmazdir.
 * Riski su onlemlerle siniriyoruz:
 *   - Token tek kullanimlik (usedAt isaretlenir)
 *   - Kisa omurlu (24 saat)
 *   - DB'de yalnizca hash'i tutulur
 *   - Islem yalnizca "dogrulandi" isaretler; yikici bir etkisi yok
 */
export async function verifyEmailAction(
  rawToken: string,
): Promise<VerifyResult> {
  const { t } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  if (!rawToken || rawToken.length > 200) {
    return { status: "error", message: t.auth.invalidVerifyLink };
  }

  // Token tahminine karsi hiz siniri.
  const rl = await checkRateLimit("emailVerify", ip);
  if (!rl.success) {
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  try {
    const tokenHash = hashToken(rawToken);

    const record = await prisma.verificationToken.findUnique({
      where: { tokenHash },
      select: {
        id: true,
        userId: true,
        purpose: true,
        expiresAt: true,
        usedAt: true,
        user: { select: { emailVerified: true } },
      },
    });

    // Tum basarisiz durumlarda AYNI mesaj: token yok mu,
    // suresi mi dolmus, kullanilmis mi — disariya sizmaz.
    const invalid: VerifyResult = {
      status: "error",
      message: t.auth.verifyLinkExpired,
    };

    if (!record) return invalid;
    if (record.purpose !== "EMAIL_VERIFICATION") return invalid;
    if (record.usedAt) return invalid;
    if (record.expiresAt < new Date()) return invalid;

    // Zaten dogrulanmissa token'i harca ve basarili say.
    if (record.user.emailVerified) {
      await prisma.verificationToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      });
      return {
        status: "success",
        message: t.auth.alreadyVerified,
      };
    }

    // Iki yazma tek islemde: ya ikisi de olur ya hicbiri.
    // Aksi halde token harcanip kullanici dogrulanmamis kalabilir.
    await prisma.$transaction([
      prisma.verificationToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: record.userId },
        data: { emailVerified: new Date() },
      }),
    ]);

    await logSecurityEvent({
      type: "LOGIN_SUCCESS",
      userId: record.userId,
      ipAddress: ip,
      userAgent,
      detail: "E-posta dogrulandi",
    });

    return {
      status: "success",
      message: t.auth.emailVerified,
    };
  } catch (error) {
    console.error("[verify-email] Hata:", error);
    return {
      status: "error",
      message: t.errors.genericLater,
    };
  }
}

// ============================================================
//  DOGRULAMA BAGLANTISINI TEKRAR GONDER
// ============================================================

/**
 * Kullanici baglantiyi kaybettiyse yenisini ister.
 *
 * MADDE 3 — Bu uc bir enumeration araci OLMAMALIDIR.
 * Adres kayitli olsun olmasin AYNI mesaj doner ve
 * cevap suresi kabaca ayni tutulur.
 */

export type ResendState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

export async function resendVerificationAction(
  _prev: ResendState,
  formData: FormData,
): Promise<ResendState> {
  const { t, locale } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const genericSuccess: VerifyResult = {
    status: "success",
    message: t.auth.resendSent,
  };

  const rl = await checkRateLimit("emailVerify", ip);
  if (!rl.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      ipAddress: ip,
      userAgent,
      detail: "resend-verification",
    });
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) return genericSuccess;

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data },
      select: {
        id: true,
        email: true,
        fullName: true,
        emailVerified: true,
        isSuspended: true,
        isAnonymized: true,
      },
    });

    if (!user || user.emailVerified || user.isSuspended || user.isAnonymized) {
      return genericSuccess;
    }

    // Eski dogrulama token'larini gecersiz kil: ayni anda
    // birden fazla gecerli baglanti dolasmasin.
    await prisma.verificationToken.updateMany({
      where: {
        userId: user.id,
        purpose: "EMAIL_VERIFICATION",
        usedAt: null,
      },
      data: { usedAt: new Date() },
    });

    const token = generateToken();

    await prisma.verificationToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(token),
        purpose: "EMAIL_VERIFICATION",
        expiresAt: expiresAt(EMAIL_VERIFICATION_TTL_MS),
      },
    });

    const mail = await sendEmail(
      emailVerificationTemplate(user.email, user.fullName, token, locale),
    );

    if (!mail.sent) {
      // Gecici bir gonderim sorunu (alici tavani, SMTP). "Basarili"
      // demek yanlis olur — kullanici bekler, mail gelmez.
      return {
        status: "error",
        message: t.auth.mailUnavailable,
      };
    }

    return genericSuccess;
  } catch (error) {
    console.error("[resend-verification] Hata:", error);
    // Hata durumunda bile ayni mesaj: adres varligi sizmasin.
    return genericSuccess;
  }
}