"use server";

import { z } from "zod";
import {
  getClientIp,
  getUserAgent,
  checkRateLimit,
  verifyTurnstile,
  logSecurityEvent,
  sendEmail,
} from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";
import { translateFieldErrors } from "@/i18n/validation";

// ============================================================
//  ILETISIM FORMU
//
//  ARAYUZ SOZLESMESI:
//    name="name" "email" "subject" "message"
//    name="cf-turnstile-response"
//
//  BU UC UYELIK GEREKTIRMEZ — bu yuzden ozellikle
//  korunmasi gerekir: spam, header injection ve
//  kaynak tuketimi.
// ============================================================

export type ContactState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[]>;
    }
  | { status: "success"; message: string };

const contactSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Adınızı yazın.")
    .max(100, "Ad çok uzun."),

  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Geçerli bir e-posta adresi girin.")
    .max(254),

  subject: z
    .string()
    .trim()
    .min(3, "Konu en az 3 karakter olmalı.")
    .max(150, "Konu çok uzun."),

  /*
    Ust sinir onemli: sinirsiz uzunlukta mesaj hem
    e-posta gonderimini zorlar hem kaynak tuketimi
    saldirisina acik birakir (MADDE 16.2).
  */
  message: z
    .string()
    .trim()
    .min(10, "Mesajınız çok kısa.")
    .max(3000, "Mesaj en fazla 3000 karakter olabilir."),

  turnstileToken: z.string().max(2048).nullish().transform((v) => v ?? ""),
});

function toFieldErrors(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_form");
    (out[key] ??= []).push(issue.message);
  }
  return out;
}

/**
 * Header injection koruması.
 *
 * E-posta basliklarina satir sonu karakteri sizarsa
 * saldirgan yeni basliklar ekleyebilir (Bcc gibi) ve
 * sunucumuzu spam gonderimi icin kullanabilir.
 */
function stripNewlines(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

export async function sendContactAction(
  _prev: ContactState,
  formData: FormData,
): Promise<ContactState> {
  const { t } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // MADDE 16.2 — IP bazli hiz siniri.
  // Uyeliksiz uc oldugu icin tek koruma budur.
  const rl = await checkRateLimit("api", `contact:${ip}`);

  if (!rl.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      ipAddress: ip,
      userAgent,
      detail: "contact-form",
    });
    return {
      status: "error",
      message: t.contact.tooManyMessages,
    };
  }

  const parsed = contactSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    subject: formData.get("subject"),
    message: formData.get("message"),
    turnstileToken: formData.get("cf-turnstile-response"),
  });

  if (!parsed.success) {
    const fieldErrors = translateFieldErrors(toFieldErrors(parsed.error), t);
    const count = Object.keys(fieldErrors).length;

    return {
      status: "error",
      message: t.auth.fieldProblems(count),
      fieldErrors,
    };
  }

  const d = parsed.data;

  // MADDE 16.4 — Captcha sunucu tarafinda dogrulanir.
  const captchaOk = await verifyTurnstile(d.turnstileToken, ip);
  if (!captchaOk) {
    return {
      status: "error",
      message: t.auth.captchaFailed,
    };
  }

  const to = process.env.CONTACT_EMAIL ?? process.env.EMAIL_FROM;

  if (!to) {
    console.error("[contact] CONTACT_EMAIL tanimli degil.");
    return {
      status: "error",
      message: t.contact.unavailable,
    };
  }

  try {
    /*
      Kullanicinin adresi "replyTo" olarak veriliyor,
      "from" olarak DEGIL.

      From alanina kullanici adresi konsaydi SPF/DKIM
      dogrulamasi basarisiz olur, mesajlar spam'e duser
      ve alan adimizin itibari zedelenirdi.
    */
    const result = await sendEmail({
      to,
      replyTo: d.email,
      subject: `İletişim formu: ${stripNewlines(d.subject)}`,
      text: [
        `Gönderen : ${stripNewlines(d.name)}`,
        `E-posta  : ${d.email}`,
        `IP       : ${ip}`,
        "",
        "Mesaj:",
        d.message,
      ].join("\n"),
      // Kullanici mesaji KACISLI basiliyor: gelen
      // kutusunda HTML olarak yorumlanmamali.
      html: [
        `<p><strong>Gönderen:</strong> ${escapeHtml(d.name)}</p>`,
        `<p><strong>E-posta:</strong> ${escapeHtml(d.email)}</p>`,
        `<p><strong>IP:</strong> ${escapeHtml(ip)}</p>`,
        `<hr>`,
        `<p style="white-space:pre-wrap">${escapeHtml(d.message)}</p>`,
      ].join(""),
    });

    if (!result.sent) {
      return {
        status: "error",
        message: t.contact.sendFailed,
      };
    }

    return {
      status: "success",
      message: t.contact.sent,
    };
  } catch (error) {
    console.error("[contact] Hata:", error);
    return {
      status: "error",
      message: t.contact.sendFailed,
    };
  }
}

/**
 * HTML kacisi.
 *
 * Kullanici mesaji e-posta govdesine HTML olarak girecegi
 * icin kacislanmali. Aksi halde gonderilen icerik
 * yoneticinin gelen kutusunda calisan bir baglanti veya
 * bicimlendirme haline gelir.
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}