import type { EmailMessage } from "./client";
import {
  BRAND,
  MUTED,
  P,
  accountFooter,
  button,
  emailStrings,
  esc,
  firstName,
  layout,
  localizedUrl,
  safeSubject,
  type EmailLocale,
} from "./i18n";

// ============================================================
//  HESAP E-POSTA SABLONLARI — dort dilde (bkz. email/i18n.ts)
//
//  MADDE 5.3 — Sablonlara hicbir zaman su veriler girmez:
//  sifre, hash, oturum token'i, kart bilgisi, API anahtari.
//  Tek kullanimlik dogrulama token'i baglantida tasinir;
//  bu token kisa omurlu ve tek kullanimliktir.
//
//  `locale` son parametredir: cagiran taraf istegin dilini
//  (web) veya User.locale'i verir. Baglantilar o dilde acar.
// ============================================================

function greeting(locale: EmailLocale, fullName: string) {
  const name = firstName(fullName);
  return {
    html: `<p style="${P}">${esc(emailStrings(locale).hello(name))}</p>`,
    text: emailStrings(locale).hello(name),
  };
}

// ============================================================
//  1. E-POSTA DOGRULAMA (kayit ve e-posta degisikligi)
// ============================================================

export function emailVerificationTemplate(
  to: string,
  fullName: string,
  token: string,
  locale: EmailLocale = "tr",
  purpose: "signup" | "change" = "signup",
): EmailMessage {
  const s = emailStrings(locale).verify;
  const fallback = emailStrings(locale).linkFallback;
  const link = localizedUrl(locale, `/e-posta-dogrula?token=${encodeURIComponent(token)}`);
  const hi = greeting(locale, fullName);

  return {
    to,
    subject: safeSubject(purpose === "change" ? s.changeSubject : s.subject),
    critical: true,
    html: layout(
      locale,
      `${hi.html}
      <p style="${P}">${esc(s.body)}</p>
      ${button(link, s.button)}
      <p style="margin:0 0 8px;color:${BRAND.muted};font-size:13px;">${esc(fallback)}</p>
      <p dir="ltr" style="margin:0 0 16px;color:${BRAND.muted};font-size:12px;word-break:break-all;">${esc(link)}</p>
      <p style="${MUTED}">${esc(s.validity)}</p>`,
      accountFooter(locale),
    ),
    text: `${hi.text}

${s.body}
${link}

${s.validity}`,
  };
}

// ============================================================
//  2. "HESABINIZ ZATEN VAR" UYARISI
//
//  MADDE 3 — Enumeration korumasi. Kayit formunda "bu e-posta
//  kullaniliyor" DEMIYORUZ; adresin gercek sahibine bu mesaji
//  gonderiyoruz.
// ============================================================

export function accountExistsTemplate(
  to: string,
  fullName: string,
  locale: EmailLocale = "tr",
): EmailMessage {
  const s = emailStrings(locale).exists;
  const resetLink = localizedUrl(locale, "/sifremi-unuttum");
  const hi = greeting(locale, fullName);

  return {
    to,
    subject: safeSubject(s.subject),
    html: layout(
      locale,
      `${hi.html}
      <p style="${P}">${esc(s.body)}</p>
      <p style="${P}">${esc(s.ifYou)}</p>
      ${button(resetLink, s.button)}
      <p style="${MUTED}">${esc(s.notYou)}</p>`,
      accountFooter(locale),
    ),
    text: `${hi.text}

${s.body}

${s.ifYou}
${resetLink}

${s.notYou}`,
  };
}

// ============================================================
//  3. SIFRE SIFIRLAMA
// ============================================================

export function passwordResetTemplate(
  to: string,
  fullName: string,
  token: string,
  locale: EmailLocale = "tr",
): EmailMessage {
  const s = emailStrings(locale).reset;
  const link = localizedUrl(locale, `/sifre-yenile?token=${encodeURIComponent(token)}`);
  const hi = greeting(locale, fullName);

  return {
    to,
    subject: safeSubject(s.subject),
    critical: true,
    html: layout(
      locale,
      `${hi.html}
      <p style="${P}">${esc(s.body)}</p>
      ${button(link, s.button)}
      <p dir="ltr" style="margin:0 0 16px;color:${BRAND.muted};font-size:12px;word-break:break-all;">${esc(link)}</p>
      <p style="margin:0 0 8px;color:${BRAND.muted};font-size:13px;">${esc(s.validity)}</p>
      <p style="${MUTED}">${esc(s.notYou)}</p>`,
      accountFooter(locale),
    ),
    text: `${hi.text}

${s.body}
${link}

${s.validity}
${s.notYou}`,
  };
}

// ============================================================
//  4. GUVENLIK UYARILARI
//
//  MADDE 12 / 15.3 — Hesap ele gecirmeye karsi erken uyari.
// ============================================================

export function passwordChangedTemplate(
  to: string,
  fullName: string,
  locale: EmailLocale = "tr",
): EmailMessage {
  const s = emailStrings(locale).passwordChanged;
  const hi = greeting(locale, fullName);

  return {
    to,
    subject: safeSubject(s.subject),
    html: layout(
      locale,
      `${hi.html}
      <p style="${P}">${esc(s.body)}</p>
      <p style="${MUTED}"><strong>${esc(s.notYou)}</strong></p>`,
      accountFooter(locale),
    ),
    text: `${hi.text}

${s.body}

${s.notYou}`,
  };
}

export function emailChangedAlertTemplate(
  to: string,
  fullName: string,
  newEmail: string,
  locale: EmailLocale = "tr",
): EmailMessage {
  const s = emailStrings(locale).emailChanged;
  const hi = greeting(locale, fullName);

  // Yeni adresi maskele: eski adresin sahibi degisikligi anlasin,
  // ama adresin tamami aciga cikmasin.
  const [local = "", domain = ""] = newEmail.split("@");
  const masked = `${local.slice(0, 2)}${"*".repeat(Math.max(local.length - 2, 1))}@${domain}`;

  return {
    to,
    subject: safeSubject(s.subject),
    html: layout(
      locale,
      `${hi.html}
      <p style="${P}">${esc(s.body(masked))}</p>
      <p style="${MUTED}"><strong>${esc(s.notYou)}</strong></p>`,
      accountFooter(locale),
    ),
    text: `${hi.text}

${s.body(masked)}

${s.notYou}`,
  };
}
