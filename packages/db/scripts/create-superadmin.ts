import { config } from "dotenv";
import path from "node:path";
import { createInterface } from "node:readline/promises";
import { hash } from "bcryptjs";

// .env ONCE yuklenmeli. Statik "import { prisma }" kullanirsak
// modul semantigi geregi o import bu satirdan ONCE calisir ve
// DATABASE_URL henuz tanimli olmadigi icin hata firlatir.
// Bu yuzden prisma main() icinde DINAMIK olarak ice aktariliyor.
//
// Yol, process.cwd() yerine BU DOSYANIN konumundan hesaplanir:
// script kokten de (npm run seed:admin) packages/db icinden de
// calistirilabilir; cwd degisir ama dosya konumu degismez.
config({ path: path.resolve(__dirname, "../../../.env") });

const BCRYPT_COST = 12;
const PASSWORD_MIN_LENGTH = 10;

// ============================================================
//  SUPER ADMIN OLUSTURMA — MADDE 14.3
//
//  Bu script PRODUCTION'A DEPLOY EDILMEZ. Bir CLI aracidir,
//  HTTP ile erisilebilir bir uc DEGILDIR; deploy edilse bile
//  disaridan cagrilamaz. Yine de yalnizca yerelden, elle,
//  tek seferlik calistirilir.
//
//  Sifre ARGUMAN OLARAK ALINMAZ:
//    npm run seed:admin -- --password=Gizli123   ← YANLIS
//  Bu komut PowerShell/bash gecmisine duser ve orada duz
//  metin olarak kalir. Sifre prompt ile, EKRANA YAZILMADAN
//  alinir.
//
//  Kullanim:
//    npm run seed:admin
// ============================================================

/**
 * Sifreyi ekrana yazmadan okur.
 *
 * readline'in kendi question() metodu girdiyi ekranda gosterir.
 * Ham mod (raw mode) ile karakterleri kendimiz topluyoruz ve
 * hicbirini yankilamiyoruz — omuz surfing'e karsi.
 */
function hiddenPrompt(query: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const { stdin, stdout } = process;

    stdout.write(query);
    stdin.resume();

    if (typeof stdin.setRawMode !== "function") {
      reject(new Error("Bu terminal gizli girdi desteklemiyor."));
      return;
    }

    stdin.setRawMode(true);

    let value = "";

    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener("data", onData);
    };

    const onData = (chunk: Buffer) => {
      const char = chunk.toString("utf8");

      switch (char) {
        case "\r":
        case "\n":
        case "\u0004": // Ctrl+D
          cleanup();
          stdout.write("\n");
          resolve(value);
          break;

        case "\u0003": // Ctrl+C
          cleanup();
          stdout.write("\n");
          process.exit(130);
          break;

        case "\u007f": // Backspace
        case "\b":
          value = value.slice(0, -1);
          break;

        default:
          // Kontrol karakterlerini yok say.
          if (char >= " ") value += char;
      }
    };

    stdin.on("data", onData);
  });
}

/**
 * Baglanti adresinden yalnizca host ve veritabani adini cikarir.
 * MADDE 5.3 — parola ASLA ekrana yazilmaz.
 */
function describeTarget(): string {
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "";
  try {
    const parsed = new URL(url);
    return `${parsed.hostname}${parsed.pathname}`;
  } catch {
    return "(bilinmeyen)";
  }
}

async function main() {
  // Prisma'yi .env yuklendikten SONRA ice aktariyoruz.
  const { prisma } = await import("../src/index");

  const rl = createInterface({ input: process.stdin, output: process.stdout });

  console.log("\n=== TELIF_ETICARET — Super Admin Olusturma ===\n");

  // Yanlis veritabanina yazmayi onlemek icin hedefi gosterip
  // onay istiyoruz. Yerelde calistirdigini sanip production'a
  // admin acmak kolay bir hatadir.
  console.log(`Hedef veritabani : ${describeTarget()}`);
  console.log(`NODE_ENV         : ${process.env.NODE_ENV ?? "development"}\n`);

  const confirmTarget = await rl.question(
    "Bu veritabanina yazilsin mi? (evet/hayir): ",
  );
  if (confirmTarget.trim().toLowerCase() !== "evet") {
    console.log("Iptal edildi.");
    rl.close();
    await prisma.$disconnect();
    return;
  }

  // --- Mevcut super admin kontrolu ---
  const existing = await prisma.user.count({ where: { role: "SUPER_ADMIN" } });

  if (existing > 0) {
    console.log(`\nUYARI: Sistemde zaten ${existing} super admin var.`);
    const proceed = await rl.question(
      "Yine de yeni bir tane olusturulsun mu? (evet/hayir): ",
    );
    if (proceed.trim().toLowerCase() !== "evet") {
      console.log("Iptal edildi.");
      rl.close();
      await prisma.$disconnect();
      return;
    }
  }

  // --- Bilgiler ---
  const email = (await rl.question("\nE-posta       : ")).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error("Gecersiz e-posta adresi.");
    rl.close();
    await prisma.$disconnect();
    process.exit(1);
  }

  const fullName = (await rl.question("Ad Soyad      : ")).trim();
  if (fullName.length < 2) {
    console.error("Ad soyad cok kisa.");
    rl.close();
    await prisma.$disconnect();
    process.exit(1);
  }

  const phoneRaw = (await rl.question("Telefon (5XX) : ")).replace(/\D/g, "");
  const phone = phoneRaw.replace(/^90/, "").replace(/^0/, "");
  if (!/^5\d{9}$/.test(phone)) {
    console.error("Gecersiz telefon numarasi.");
    rl.close();
    await prisma.$disconnect();
    process.exit(1);
  }

  // readline'i kapatiyoruz: gizli girdi ham mod kullaniyor,
  // acik readline ile catisir.
  rl.close();

  // --- Sifre (gizli) ---
  const password = await hiddenPrompt("Sifre         : ");
  const passwordAgain = await hiddenPrompt("Sifre (tekrar): ");

  if (password !== passwordAgain) {
    console.error("\nSifreler eslesmiyor.");
    await prisma.$disconnect();
    process.exit(1);
  }

  if (password.length < PASSWORD_MIN_LENGTH) {
    console.error(`\nSifre en az ${PASSWORD_MIN_LENGTH} karakter olmali.`);
    await prisma.$disconnect();
    process.exit(1);
  }

  // --- Kayit ---
  try {
    const user = await prisma.user.create({
      data: {
        email,
        fullName,
        phone,
        passwordHash: await hash(password, BCRYPT_COST),
        role: "SUPER_ADMIN",

        // E-posta dogrulama akisi atlaniyor: bu hesabi olusturan
        // kisi zaten sunucuya ve veritabanina erisebiliyor.
        emailVerified: new Date(),

        // 2FA HENUZ KURULMADI. requireAdmin() 2FA olmadan
        // yonetim islemlerine izin VERMEZ; ilk giriste
        // kurulum ekranina yonlendirilir (MADDE 3).
        twoFactorEnabled: false,

        // Pazarlama izinleri varsayilan olarak KAPALI (IYS).
        marketingEmailConsent: false,
        marketingSmsConsent: false,
      },
      select: { id: true, email: true },
    });

    // MADDE 5.1 — Bu islem de audit log'a yazilir.
    // actorId kendisidir: hesabi olusturan disaridan bir
    // kullanici degil, sistem yoneticisidir.
    await prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: "SUPER_ADMIN_CREATED",
        entityType: "User",
        entityId: user.id,
        newValue: { role: "SUPER_ADMIN", email: user.email },
        ipAddress: "cli",
        userAgent: "seed-script",
      },
    });

    console.log("\n--- Super admin olusturuldu ---");
    console.log(`E-posta : ${user.email}`);
    console.log("\nSONRAKI ADIM: Admin paneline giris yapip iki adimli");
    console.log("dogrulamayi kurun. 2FA kurulmadan yonetim islemlerine");
    console.log("erisilemez.\n");
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      console.error("\nBu e-posta adresi zaten kayitli.");
      await prisma.$disconnect();
      process.exit(1);
    }

    // MADDE 5.3 — Hata nesnesi baglanti adresini icerebilir;
    // tam nesne degil yalnizca mesaji yazdirilir.
    console.error(
      "\nHata:",
      error instanceof Error ? error.message : "bilinmeyen hata",
    );
    await prisma.$disconnect();
    process.exit(1);
  }

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});