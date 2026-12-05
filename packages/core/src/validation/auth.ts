import { z } from "zod";
import { PASSWORD_MIN_LENGTH, PASSWORD_MAX_LENGTH } from "../auth/password";

// ============================================================
//  MADDE 1.5 — Girdi dogrulama
//
//  Client tarafi dogrulama YALNIZCA kullanici deneyimi icindir.
//  Sunucu her girdiyi bagimsiz olarak yeniden dogrular.
//  Bu semalar sunucu tarafinda calisir.
// ============================================================

/**
 * E-posta.
 *
 * Uzunluk siniri onemli: sinirsiz uzunlukta girdi hem DB'yi
 * sisirir hem de regex tabanli dogrulamada CPU tuketebilir.
 * 254 karakter RFC 5321'in ust siniridir.
 *
 * toLowerCase: "Enes@x.com" ile "enes@x.com" ayni hesap olmali;
 * aksi halde ayni adresle iki kayit acilabilir.
 */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(5, "Gecerli bir e-posta adresi girin.")
  .max(254, "E-posta adresi cok uzun.")
  .email("Gecerli bir e-posta adresi girin.");

/**
 * Sifre.
 *
 * Ust sinir guvenlik gerekcesi tasir: bcrypt 72 bayttan sonrasini
 * yok sayar, ayrica cok uzun girdi gereksiz CPU harcatir (DoS).
 *
 * Karmasiklik kurallari bilincli olarak SADE tutuldu. Zorunlu
 * ozel karakter kurallari kullaniciyi "Sifre123!" gibi tahmin
 * edilebilir kaliplara iter. Uzunluk, karmasiklikta yenilmez.
 */
export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Sifre en az ${PASSWORD_MIN_LENGTH} karakter olmali.`)
  .max(PASSWORD_MAX_LENGTH, "Sifre cok uzun.");

/**
 * Telefon numarasi.
 *
 *   Turkiye cep numarasi → 5XXXXXXXXX olarak saklanir (eski
 *   kayitlarla ayni bicim; "+90", "90", "0" oneki kabul edilir).
 *   Yurt disi numara    → E.164: "+<ulke kodu><numara>", 7-15
 *   hane. Yurt disi teslimat acik oldugu icin gerekli.
 *
 * Bosluk, tire, parantez, nokta temizlenir.
 */
const TR_MOBILE = /^(\+?90)?0?5\d{9}$/;
const E164 = /^\+[1-9]\d{6,14}$/;

export const phoneSchema = z
  .string()
  .trim()
  .transform((val) => val.replace(/[\s()\-.]/g, ""))
  .refine(
    (val) => TR_MOBILE.test(val) || E164.test(val),
    "Gecerli bir cep telefonu numarasi girin.",
  )
  .transform((val) =>
    // Turkiye: her zaman 5XXXXXXXXX. Yurt disi: E.164 oldugu gibi.
    TR_MOBILE.test(val) ? val.replace(/^\+?90/, "").replace(/^0/, "") : val,
  );

/**
 * Ad soyad.
 *
 * Karakter kisitlamasi XSS icin DEGIL — cikti kodlamasi zaten
 * React tarafindan yapiliyor. Amaç veri kalitesi ve kontrol
 * karakterlerinin (satir sonu, null byte) engellenmesi.
 */
export const fullNameSchema = z
  .string()
  .trim()
  .min(2, "Ad soyad en az 2 karakter olmali.")
  .max(100, "Ad soyad cok uzun.")
  .regex(
    /^[\p{L}\p{M}\s'.-]+$/u,
    "Ad soyad yalnizca harf ve bosluk icerebilir.",
  );

/** Turnstile token'i — MADDE 16.4. */
export const turnstileSchema = z
  .string()
  .max(2048)
  .nullish()
  .transform((v) => v ?? "");

// ============================================================
//  FORM SEMALARI
// ============================================================

export const registerSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  turnstileToken: turnstileSchema,

  // MADDE 7 — KVKK ve mesafeli satis onayi.
  // Varsayilani false; kullanici acikca isaretlemeli.
  kvkkConsent: z.literal(true, {
    error: "Aydinlatma metnini onaylamaniz gerekiyor.",
  }),

  // MADDE 7 — IYS. Ticari ileti icin ACIK RIZA sart.
  // Onceden isaretli gelemez, zorunlu tutulamaz.
  marketingEmailConsent: z.boolean().default(false),
  marketingSmsConsent: z.boolean().default(false),
});

export const loginSchema = z.object({
  email: emailSchema,
  // Girista sifre kurallari UYGULANMAZ. Eski hesaplarin sifresi
  // bugunku kurallara uymuyor olabilir; ayrica "sifreniz cok kisa"
  // demek, sifrenin uzunlugunu ele verir.
  password: z.string().min(1, "Sifrenizi girin.").max(PASSWORD_MAX_LENGTH),
  turnstileToken: turnstileSchema,
  rememberMe: z.boolean().default(false),
});

export const passwordResetRequestSchema = z.object({
  email: emailSchema,
  turnstileToken: turnstileSchema,
});

export const passwordResetSchema = z.object({
  token: z.string().min(20).max(200),
  password: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(PASSWORD_MAX_LENGTH),
  newPassword: passwordSchema,
  // Diger cihazlardaki oturumlari kapat — MADDE 12.
  revokeOtherSessions: z.boolean().default(true),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;