"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@telif-eticaret/db";
import {
  registerSchema,
  loginSchema,
  hashPassword,
  verifyPassword,
  fakePasswordCheck,
  generateToken,
  hashToken,
  expiresAt,
  EMAIL_VERIFICATION_TTL_MS,
  createSession,
  isSafeRelativePath,
  rememberUserLocale,
  toEmailLocale,
  revokeSession,
  setSessionCookie,
  clearSessionCookie,
  getClientIp,
  getUserAgent,
  getSession,
  checkRateLimit,
  clearRateLimit,
  verifyTurnstile,
  logSecurityEvent,
  evaluateLock,
  recordFailedLogin,
  clearFailedLogins,
  sendEmail,
  emailVerificationTemplate,
  accountExistsTemplate,
} from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";
import { translateFieldErrors } from "@/i18n/validation";
import type { Dictionary } from "@/i18n/dictionaries/tr";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  --- KAYIT  →  registerAction ---
//    fullName · email · phone · password
//    kvkkConsent (ZORUNLU) · marketingEmailConsent
//    marketingSmsConsent · cf-turnstile-response
//
//  --- GIRIS  →  loginAction ---
//    email · password · rememberMe · cf-turnstile-response
//    2FA kapali → /hesabim · acik → /iki-adimli
//
//  --- CIKIS  →  logoutAction ---  parametresiz
// ============================================================

export type ActionState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[]>;
      /** Hata sonrasi formun bosalmamasi icin — SIFRE HARIC. */
      values?: Record<string, string>;
    }
  | { status: "success"; message: string };

// Mesajlar sozlukte (t.auth). Ikisi ozellikle onemli:
//
//  invalidCredentials — MADDE 3: kimlik sizdirmayi onleyen
//    tek tip mesaj.
//  registerSuccess — kayit sonucunda HER ZAMAN donen mesaj.
//    Adres yeni de olsa, zaten kayitli da olsa ayni metin
//    gider; kayit formu "kim musteridir" sorgulama araci olamaz.

/**
 * Kilit suresini dakika olarak yazar. core'daki
 * formatLockRemaining Turkce metin uretir; burada dile gore.
 */
function lockedMessage(t: Dictionary, remainingMs: number): string {
  return t.auth.locked(Math.max(1, Math.ceil(remainingMs / 60_000)));
}

/**
 * Zod hatalarini alan bazli haritaya cevirir.
 *
 * error.flatten() yerine issues uzerinden gidiyoruz:
 * flatten'in cikti sekli Zod surumleri arasinda degisti ve
 * sessizce bos harita dondurebiliyor.
 */
function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_form");
    (out[key] ??= []).push(issue.message);
  }

  return out;
}

// ============================================================
//  KAYIT
// ============================================================

export async function registerAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { t, locale } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // Hata durumunda forma geri yazilacak degerler.
  // SIFRE BILINCLI OLARAK YOK — yeniden gonderilmemeli.
  const values = {
    fullName: String(formData.get("fullName") ?? ""),
    email: String(formData.get("email") ?? ""),
    phone: String(formData.get("phone") ?? ""),
  };

  // --- 1. Rate limit (Katman A) ---
  const rl = await checkRateLimit("register", ip);
  if (!rl.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      ipAddress: ip,
      userAgent,
      detail: "register",
    });
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
      values,
    };
  }

  // --- 2. Girdi dogrulama (MADDE 1.5) ---
  const parsed = registerSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    password: formData.get("password"),
    turnstileToken: formData.get("cf-turnstile-response"),
    kvkkConsent: formData.get("kvkkConsent") === "on",
    marketingEmailConsent: formData.get("marketingEmailConsent") === "on",
    marketingSmsConsent: formData.get("marketingSmsConsent") === "on",
  });

  if (!parsed.success) {
    const fieldErrors = translateFieldErrors(toFieldErrors(parsed.error), t);
    const count = Object.keys(fieldErrors).length;

    return {
      status: "error",
      message: t.auth.fieldProblems(count),
      fieldErrors,
      values,
    };
  }

  const data = parsed.data;

  // --- 3. Captcha (MADDE 16.4) ---
  const captchaOk = await verifyTurnstile(data.turnstileToken, ip);
  if (!captchaOk) {
    return {
      status: "error",
      message: t.auth.captchaFailed,
      values,
    };
  }

  try {
    const passwordHash = await hashPassword(data.password);
    const verificationToken = generateToken();

    // MADDE 1.4 — Mass assignment koruması.
    // Alanlar TEK TEK yaziliyor. role, isSuspended, emailVerified
    // gibi alanlar burada YOK — client bunlari asla belirleyemez.
    await prisma.user.create({
      data: {
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        passwordHash,
        marketingEmailConsent: data.marketingEmailConsent,
        marketingSmsConsent: data.marketingSmsConsent,
        consentUpdatedAt: new Date(),
        locale,
        tokens: {
          create: {
            tokenHash: hashToken(verificationToken), // ham token DB'de YOK
            purpose: "EMAIL_VERIFICATION",
            expiresAt: expiresAt(EMAIL_VERIFICATION_TTL_MS),
          },
        },
      },
    });

    // Dogrulama maili KRITIK degildir (hesap zaten olusturuldu),
    // ama gonderilemediyse kullaniciya soylenmeli — yoksa
    // "kaydiniz olusturuldu" der ama link asla gelmez ve
    // kullanici neden dogrulayamadigini anlamaz.
    const mail = await sendEmail(
      emailVerificationTemplate(data.email, data.fullName, verificationToken, locale),
    );

    if (!mail.sent) {
      return {
        status: "error",
        message: t.auth.verificationMailFailed,
      };
    }

    return { status: "success", message: t.auth.registerSuccess };
  } catch (error) {
    // --- E-posta zaten kayitli ---
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      // MADDE 3 — Enumeration koruması.
      // "Bu adres kullaniliyor" DEMIYORUZ. Adresin gercek
      // sahibine bilgilendirme gonderiyoruz.
      try {
        const existing = await prisma.user.findUnique({
          where: { email: data.email },
          select: { email: true, fullName: true, isAnonymized: true, locale: true },
        });

        if (existing && !existing.isAnonymized) {
          await sendEmail(
            accountExistsTemplate(
              existing.email,
              existing.fullName,
              // Uyari hesap SAHIBINE gider: istegi yapanin degil, sahibin dili.
              toEmailLocale(existing.locale),
            ),
          );
        }
      } catch (mailError) {
        console.error("[register] Uyari maili gonderilemedi:", mailError);
      }

      return { status: "success", message: t.auth.registerSuccess };
    }

    // MADDE 21 — Ic hata detayi kullaniciya GITMEZ.
    console.error("[register] Hata:", error);
    return { status: "error", message: t.errors.genericLater, values };
  }
}

// ============================================================
//  GIRIS
// ============================================================

export async function loginAction(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const { t, href, locale } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const values = { email: String(formData.get("email") ?? "") };

  /*
    GERI DONUS ADRESI — MADDE 28 (Open redirect)

    Yalnizca SITE ICI goreli yol kabul edilir.
    Tam URL kabul edilseydi saldirgan
    /giris?donus=https://sahte-site.com baglantisi
    hazirlar, kullanici gercek sitede giris yapip
    kimlik avi sayfasina duserdi.

    "//" ile baslayan yollar da reddedilir: "//kotu.site"
    tarayicida protokol-goreli TAM URL olarak yorumlanir.
  */
  // "/\evil.com", "/%2F%2Fevil" gibi bicimler de reddedilir
  // (bkz. core security/safe-path.ts).
  const rawReturn = String(formData.get("donus") ?? "");
  const safeReturn = isSafeRelativePath(rawReturn) ? rawReturn : href("/hesabim");
  

  // --- 1. Rate limit (Katman A) ---
  const rl = await checkRateLimit("login", ip);
  if (!rl.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      ipAddress: ip,
      userAgent,
      detail: "login",
    });
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
      values,
    };
  }

  // --- 2. Girdi dogrulama ---
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    turnstileToken: formData.get("cf-turnstile-response"),
    rememberMe: formData.get("rememberMe") === "on",
  });

  if (!parsed.success) {
    // MADDE 3 — Giriste ALAN BAZLI hata VERILMEZ.
    return { status: "error", message: t.auth.invalidCredentials, values };
  }

  const { email, password, turnstileToken, rememberMe } = parsed.data;

  // --- 3. Captcha ---
  const captchaOk = await verifyTurnstile(turnstileToken, ip);
  if (!captchaOk) {
    return {
      status: "error",
      message: t.auth.captchaFailed,
      values,
    };
  }

  // 2FA acikse dogrulama sayfasina yonlendirilecek.
  // redirect() try blogunun DISINDA cagrilmali.
  let redirectTo = safeReturn;

  try {
    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        passwordHash: true,
        emailVerified: true,
        isSuspended: true,
        isAnonymized: true,
        failedLoginAttempts: true,
        lockedUntil: true,
        twoFactorEnabled: true,
      },
    });

    // --- 4. Kullanici yoksa: SAHTE bcrypt calistir ---
    // MADDE 3 — Timing attack koruması.
    if (!user || user.isAnonymized) {
      await fakePasswordCheck(password);
      await logSecurityEvent({
        type: "LOGIN_FAILED",
        email,
        ipAddress: ip,
        userAgent,
        detail: "Kullanici bulunamadi",
      });
      return { status: "error", message: t.auth.invalidCredentials, values };
    }

    // --- 5. Hesap kilidi (Katman B) ---
    const lock = evaluateLock(user.lockedUntil);
    if (lock.locked) {
      await logSecurityEvent({
        type: "ACCOUNT_LOCKED",
        userId: user.id,
        email,
        ipAddress: ip,
        userAgent,
        detail: "Kilitli hesaba giris denemesi",
      });
      return {
        status: "error",
        message: lockedMessage(t, lock.remainingMs),
        values,
      };
    }

    // --- 6. Sifre dogrulama ---
    const passwordOk = await verifyPassword(password, user.passwordHash);

    if (!passwordOk) {
      const newLock = await recordFailedLogin(user.id);

      await logSecurityEvent({
        type: newLock.locked ? "ACCOUNT_LOCKED" : "LOGIN_FAILED",
        userId: user.id,
        email,
        ipAddress: ip,
        userAgent,
        detail: newLock.locked
          ? "Esik asildi, hesap kilitlendi"
          : "Hatali sifre",
      });

      if (newLock.locked) {
        return {
          status: "error",
          message: lockedMessage(t, newLock.remainingMs),
          values,
        };
      }

      return { status: "error", message: t.auth.invalidCredentials, values };
    }

    // --- 7. Askiya alinmis hesap ---
    // Sifre DOGRU oldugu icin acik mesaj verilebilir:
    // kullanici zaten kimligini kanitladi.
    if (user.isSuspended) {
      await logSecurityEvent({
        type: "UNAUTHORIZED_ACCESS",
        userId: user.id,
        email,
        ipAddress: ip,
        userAgent,
        detail: "Askiya alinmis hesaba giris denemesi",
      });
      return {
        status: "error",
        message: t.auth.suspended,
        values,
      };
    }

    // --- 8. E-posta dogrulanmamis ---
    if (!user.emailVerified) {
      return {
        status: "error",
        message: t.auth.emailNotVerified,
        values,
      };
    }

    // --- 9. Basarili: sayaclari temizle ---
    await clearFailedLogins(user.id);
    await clearRateLimit("login", ip);
    await rememberUserLocale(user.id, locale);

    // --- 10. Oturum olustur ---
    // MADDE 3 — 2FA aciksa oturum BEKLEYEN olarak olusturulur.
    const { token, expiresAt: sessionExpiry } = await createSession({
      userId: user.id,
      ipAddress: ip,
      userAgent,
      rememberMe,
      pendingTwoFactor: user.twoFactorEnabled,
    });

    await setSessionCookie(token, sessionExpiry);

    await logSecurityEvent({
      type: "LOGIN_SUCCESS",
      userId: user.id,
      email,
      ipAddress: ip,
      userAgent,
      detail: user.twoFactorEnabled
        ? "Sifre dogrulandi, 2FA bekleniyor"
        : undefined,
    });

      if (user.twoFactorEnabled) {
      // Donus adresi 2FA adiminda da korunur.
      redirectTo = `${href("/iki-adimli")}?donus=${encodeURIComponent(safeReturn)}`;
    }
  } catch (error) {
    console.error("[login] Hata:", error);
    return { status: "error", message: t.errors.genericLater, values };
  }

  redirect(redirectTo);
}

// ============================================================
//  CIKIS
// ============================================================

export async function logoutAction(): Promise<void> {
  const { href } = await getI18n();
  const session = await getSession();

  if (session) {
    // MADDE 12 — Cookie'yi silmek YETMEZ.
    // Oturum sunucu tarafinda gecersiz kilinir.
    await revokeSession(session.sessionId);
  }

  await clearSessionCookie();
  redirect(href("/"));
}