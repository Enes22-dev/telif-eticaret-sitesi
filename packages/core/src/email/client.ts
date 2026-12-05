import type { Transporter } from "nodemailer";
import { checkRateLimit } from "../ratelimit";

// ============================================================
//  E-POSTA GONDERIMI — SMTP
//
//  EMAIL_DRIVER:
//    "smtp"    → nodemailer, herhangi bir SMTP saglayici
//    "console" → gelistirme; e-posta terminale yazilir
//
//  Surucu deseni korunuyor: ileride saglayici degisirse
//  yalnizca bu dosyaya dokunulur, sablonlar ve akislar
//  etkilenmez.
// ============================================================

export type EmailMessage = {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Gonderim basarisiz olursa akisi kesmeli mi? */
  critical?: boolean;
  /**
   * Yanit adresi.
   *
   * Iletisim formunda kullanicinin adresi BURAYA konur,
   * "from" alanina DEGIL. From'a kullanici adresi
   * konsaydi SPF/DKIM dogrulamasi basarisiz olur,
   * mesajlar spam'e duser ve alan adimizin itibari
   * zedelenirdi.
   */
  replyTo?: string;
};

export type EmailResult = { sent: boolean; id?: string };

// ============================================================
//  MADDE 1.5 — Baslik enjeksiyonu koruması
//
//  SMTP'de bu GERCEK bir tehdittir. Basliklar satir sonu ile
//  ayrilir; alici veya konu alanina \r\n sokan bir saldirgan
//  kendi basligini ekleyebilir:
//
//    to: "kurban@x.com\r\nBcc: 5000-adres@..."
//
//  Sonuc: gonderim altyapin spam icin kullanilir, IP itibarin
//  yanar, tum e-postalarin spam'e duser.
//
//  Zod semasi zaten e-posta formatini dogruluyor, ama bu
//  kontrol surucuden bagimsiz son savunma hattidir.
// ============================================================

function assertSafeHeader(value: string, field: string): void {
  if (/[\r\n\0]/.test(value)) {
    throw new Error(`Gecersiz ${field} degeri.`);
  }
}

/**
 * MADDE 5.3 — Loglara tam e-posta adresi yazilmaz.
 * Loglar kisisel veri deposuna donusmemeli (KVKK, veri minimizasyonu).
 */
function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "[gecersiz]";
  return `${local.slice(0, 2)}***@${domain}`;
}

// ============================================================
//  TRANSPORTER — tekil ornek
//
//  Her e-postada yeni SMTP baglantisi acmak pahalidir:
//  TCP el sikismasi + TLS anlasmasi + kimlik dogrulama.
//  Havuzlu tekil transporter baglantiyi yeniden kullanir.
// ============================================================

let transporterPromise: Promise<Transporter> | null = null;

async function getTransporter(): Promise<Transporter> {
  if (transporterPromise) return transporterPromise;

  transporterPromise = (async () => {
    const nodemailer = await import("nodemailer");

    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT ?? 587);
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASSWORD;

    if (!host || !user || !pass) {
      throw new Error(
        "SMTP yapilandirmasi eksik: SMTP_HOST, SMTP_USER, SMTP_PASSWORD gerekli.",
      );
    }

    // ------------------------------------------------------
    //  IMPLICIT TLS mi STARTTLS mi?
    //
    //  Bu iki mod BIRBIRIYLE DEGISTIRILEMEZ ve karistirmak
    //  sessiz bir ariza uretir:
    //
    //    465 → baglanti ACILIR ACILMAZ TLS (implicit / SMTPS)
    //    587 → duz TCP baslar, STARTTLS komutuyla sifrelenir
    //
    //  587'ye implicit TLS ile baglanmak, sunucunun duz metin
    //  bekledigi yere TLS ClientHello gondermek demektir:
    //  el sikismasi tamamlanmaz ve baglanti timeout'a kadar
    //  asili kalir. Belirti "sifre yanlis" degil, "e-posta
    //  gitmiyor ve neden belli degil" seklindedir.
    //
    //  Bu yuzden PORT belirleyicidir. SMTP_SECURE yalnizca
    //  standart disi bir portta (ornegin 2465) implicit TLS
    //  gerektiginde devreye girer; 587'de yok sayilir.
    // ------------------------------------------------------
    const secureRequested = process.env.SMTP_SECURE === "true";
    const secure = port === 465 ? true : port === 587 ? false : secureRequested;

    if (secureRequested && !secure) {
      // Yapilandirma hatasi sessizce duzeltilmez — bir dahaki
      // sefere dogrusu yazilsin diye uyari birakilir.
      console.warn(
        `[email] SMTP_SECURE=true ancak port ${port}. Bu port STARTTLS ` +
          "kullanir; implicit TLS yok sayildi. Implicit TLS icin port 465 kullanin.",
      );
    }

    return nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },

      // ------------------------------------------------------
      //  MADDE 0 — Sifresiz gonderim KABUL EDILMEZ.
      //  secure=false oldugunda (ornegin port 587) STARTTLS zorunlu
      //  kilinir. Bu olmadan nodemailer, sunucu STARTTLS
      //  desteklemiyorsa duz metin gondermeye devam eder;
      //  kimlik bilgileri ve e-posta icerigi agda aciga cikar.
      // ------------------------------------------------------
      requireTLS: true,

      tls: {
        // ASLA false yapilmaz. false, ortadaki adam saldirisina
        // kapiyi acar: sahte sertifikali bir sunucu SMTP
        // kimlik bilgilerini toplayabilir.
        rejectUnauthorized: true,
        minVersion: "TLSv1.2",
      },

      // Baglanti havuzu.
      pool: true,
      maxConnections: 3,
      maxMessages: 100,

      // MADDE 0 — Yanit vermeyen sunucu istegi sonsuza kadar
      // bekletmemeli; istek zincirini kilitler.
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  })();

  return transporterPromise;
}

async function sendViaSmtp(msg: EmailMessage): Promise<EmailResult> {
  const from = process.env.EMAIL_FROM;
  if (!from) throw new Error("EMAIL_FROM tanimli degil.");

  const transporter = await getTransporter();

  const info = await transporter.sendMail({
    from,
    to: msg.to,
    subject: msg.subject,
    html: msg.html,
    text: msg.text,
    replyTo: msg.replyTo,
  });

  return { sent: true, id: info.messageId };
}

async function sendViaConsole(msg: EmailMessage): Promise<EmailResult> {
  console.info(
    [
      "",
      "═══════════════ E-POSTA (gelistirme) ═══════════════",
      `Alici : ${msg.to}`,
      `Konu  : ${msg.subject}`,
      "───────────────────────────────────────────────────",
      msg.text,
      "═══════════════════════════════════════════════════",
      "",
    ].join("\n"),
  );
  return { sent: true, id: "console" };
}

/**
 * E-posta gonderir.
 *
 * critical=false (varsayilan): gonderim basarisiz olsa da
 * cagiran akis devam eder. Ornek: "hos geldiniz" maili
 * gitmedi diye kayit iptal edilmez.
 *
 * critical=true: hata firlatilir. Ornek: sifre sifirlama —
 * kullaniciya "maili gonderdik" demek yanlis olur.
 */
export async function sendEmail(msg: EmailMessage): Promise<EmailResult> {
  assertSafeHeader(msg.to, "alici");
  assertSafeHeader(msg.subject, "konu");

  // replyTo da bir e-posta basligidir: satir sonu karakteri
  // sizarsa saldirgan yeni basliklar ekleyebilir (Bcc gibi)
  // ve sunucumuzu spam gonderimi icin kullanabilir.
  // Iletisim formunda bu deger DOGRUDAN kullanicidan geliyor.
  if (msg.replyTo) assertSafeHeader(msg.replyTo, "yanit adresi");

  // ----------------------------------------------------------
  //  GONDERIM TAVANLARI
  //
  //  Akis bazli limitler (kayit 5/saat, sifirlama 3/saat)
  //  IP'ye bakar. Saldirgan IP degistirip ayni adrese mail
  //  yagdirabilir. Asagidaki iki kural farkli seye bakar:
  //    - emailRecipient → ADRESE (mail bombardimani)
  //    - emailGlobal    → TOPLAMA (kota tukenmesi, hata dongusu)
  // ----------------------------------------------------------

  const perRecipient = await checkRateLimit("emailRecipient", msg.to);
  if (!perRecipient.success) {
    console.warn("[email] Alici tavani asildi:", maskEmail(msg.to));
    if (msg.critical) throw new Error("E-posta gonderilemedi.");
    return { sent: false };
  }

  const global = await checkRateLimit("emailGlobal", "all");
  if (!global.success) {
    // Bu esik normal kullanimda ASILMAZ. Asildiysa ya bir
    // hata dongusu var ya da kotuye kullanim. Sentry kurulunca
    // burasi alarm uretmeli.
    console.error("[email] GLOBAL gonderim tavani asildi.");
    if (msg.critical) throw new Error("E-posta gonderilemedi.");
    return { sent: false };
  }

  const driver =
    process.env.EMAIL_DRIVER ?? (process.env.SMTP_HOST ? "smtp" : "console");

  // MADDE 0: production'da e-posta sessizce konsola yazilamaz.
  // Sifre sifirlama maili gitmiyorsa kullanici hesabina erisemez;
  // bunun fark edilmeden calismasi kabul edilemez.
  if (driver === "console" && process.env.NODE_ENV === "production") {
    throw new Error(
      "E-posta surucusu yapilandirilmamis. Production'da console surucusu kullanilamaz.",
    );
  }

  try {
    if (driver === "smtp") return await sendViaSmtp(msg);
    return await sendViaConsole(msg);
  } catch (error) {
    // MADDE 5.3 — Hata nesnesi SMTP kimlik bilgilerini veya
    // sunucu yanitini icerebilir. Yalnizca mesaji loglanir,
    // tam nesne degil. Alici adresi de maskelenir.
    const reason = error instanceof Error ? error.message : "bilinmeyen hata";
    console.error(
      `[email] Gonderim basarisiz (${maskEmail(msg.to)}):`,
      reason,
    );

    if (msg.critical) {
      // Cagiran tarafa da ic detay sizdirmiyoruz.
      throw new Error("E-posta gonderilemedi.");
    }
    return { sent: false };
  }
}

/**
 * SMTP baglantisini dogrular.
 * Yayina almadan once calistirilir; yanlis yapilandirma
 * ilk sifre sifirlama talebinde degil, simdi fark edilir.
 */
export async function verifySmtpConnection(): Promise<boolean> {
  try {
    const transporter = await getTransporter();
    await transporter.verify();
    return true;
  } catch (error) {
    const reason = error instanceof Error ? error.message : "bilinmeyen hata";
    console.error("[email] SMTP dogrulamasi basarisiz:", reason);
    return false;
  }
}