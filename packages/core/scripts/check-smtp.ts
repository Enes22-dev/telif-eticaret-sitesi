import { config } from "dotenv";
import path from "node:path";
import { verifySmtpConnection, sendEmail } from "../src/email/client";

config({ path: path.resolve(process.cwd(), "../../.env") });

// ============================================================
//  SMTP TANI ARACI
//
//    npm run check:smtp                    → yalnizca baglanti
//    npm run check:smtp -- adres@ornek.com → test maili de gonderir
//
//  Yayina almadan once calistirilir. Yanlis yapilandirma ilk
//  sifre sifirlama talebinde degil, BURADA fark edilsin.
// ============================================================

/** Parola ve kullanici adi ekrana BASILMAZ; yalnizca var/yok. */
function present(value: string | undefined): string {
  return value && value.length > 0 ? "tanimli" : "EKSIK";
}

function reportConfig(): boolean {
  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT ?? 587);
  const secureRequested = process.env.SMTP_SECURE === "true";
  const driver =
    process.env.EMAIL_DRIVER ?? (process.env.SMTP_HOST ? "smtp" : "console");

  console.log("Yapilandirma");
  console.log("────────────────────────────────────────────");
  console.log(`  EMAIL_DRIVER   : ${driver}`);
  console.log(`  SMTP_HOST      : ${host ?? "EKSIK"}`);
  console.log(`  SMTP_PORT      : ${port}`);
  console.log(`  SMTP_USER      : ${present(process.env.SMTP_USER)}`);
  console.log(`  SMTP_PASSWORD  : ${present(process.env.SMTP_PASSWORD)}`);
  console.log(`  EMAIL_FROM     : ${process.env.EMAIL_FROM ?? "EKSIK"}`);

  // Gercekte kullanilacak mod — client.ts ile ayni mantik.
  const secure = port === 465 ? true : port === 587 ? false : secureRequested;
  console.log(
    `  Sifreleme      : ${secure ? "implicit TLS (SMTPS)" : "STARTTLS"}`,
  );
  console.log("");

  let ok = true;

  if (driver === "console") {
    console.log(
      "NOT: EMAIL_DRIVER=console. E-postalar terminale yazilir, GONDERILMEZ.\n" +
        "     Gercek gonderim icin EMAIL_DRIVER=\"smtp\" yapin.\n",
    );
    return false;
  }

  if (!host || !process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
    console.error("HATA: SMTP_HOST, SMTP_USER ve SMTP_PASSWORD zorunlu.\n");
    ok = false;
  }

  if (!process.env.EMAIL_FROM) {
    console.error("HATA: EMAIL_FROM tanimli degil.\n");
    ok = false;
  }

  // En sik yapilan hata: 587 portuna implicit TLS ile baglanmak.
  // Belirtisi "parola yanlis" degil, baglantinin asili kalmasidir.
  if (secureRequested && port === 587) {
    console.warn(
      "UYARI: SMTP_SECURE=\"true\" ama port 587. Bu port STARTTLS kullanir.\n" +
        "       Kod bunu otomatik duzeltiyor, ancak .env dosyasinda\n" +
        "       SMTP_SECURE=\"false\" yazmak dogrusudur.\n" +
        "       (Implicit TLS istiyorsaniz SMTP_PORT=\"465\" yapin.)\n",
    );
  }

  if (!secureRequested && port === 465) {
    console.warn(
      "UYARI: Port 465 implicit TLS ister. SMTP_SECURE=\"true\" yapin.\n",
    );
  }

  // EMAIL_FROM alan adi ile SMTP kullanicisinin alan adi farkliysa
  // saglayici cogu zaman gonderimi reddeder ya da mesaj spam'e duser
  // (SPF/DKIM hizalamasi).
  const fromDomain = process.env.EMAIL_FROM?.match(/@([^\s>]+)/)?.[1];
  const userDomain = process.env.SMTP_USER?.match(/@(.+)/)?.[1];
  if (fromDomain && userDomain && fromDomain !== userDomain) {
    console.warn(
      `UYARI: EMAIL_FROM alan adi (${fromDomain}) ile SMTP kullanicisinin\n` +
        `       alan adi (${userDomain}) farkli. Cogu saglayici bunu reddeder\n` +
        "       veya mesaj spam'e duser (SPF/DKIM hizalamasi).\n",
    );
  }

  return ok;
}

async function main() {
  const configOk = reportConfig();
  if (!configOk) process.exit(1);

  console.log("Baglanti kuruluyor...\n");

  const ok = await verifySmtpConnection();
  if (!ok) {
    console.error(
      "BASARISIZ.\n\n" +
        "Sik nedenler:\n" +
        "  - Port/sifreleme uyumsuzlugu (465 ↔ true, 587 ↔ false)\n" +
        "  - Yanlis parola (Hostinger'da e-posta hesabinin parolasi,\n" +
        "    panel parolasi DEGIL)\n" +
        "  - Sunucu giden 587/465 portunu kapatmis\n",
    );
    process.exit(1);
  }
  console.log("Baglanti ve kimlik dogrulama basarili.\n");

  // Test maili adresi ARGUMAN olarak alinir, koda gomulmez.
  const to = process.argv[2];
  if (!to) {
    console.log("Test maili icin: npm run check:smtp -- adres@ornek.com");
    return;
  }

  const result = await sendEmail({
    to,
    subject: "(Telif)-ETicaret-Sitesi SMTP testi",
    html: "<p>Bu bir test mesajidir.</p>",
    text: "Bu bir test mesajidir.",
    critical: true,
  });

  console.log(result.sent ? `Gonderildi: ${result.id}` : "Gonderilemedi.");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
