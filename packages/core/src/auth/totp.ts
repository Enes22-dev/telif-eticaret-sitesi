import { randomBytes, timingSafeEqual } from "node:crypto";
import { generateSecret, generateURI, verify } from "otplib";
import {
  encrypt,
  decrypt,
  hashBackupCode,
  hashBackupCodeLegacy,
} from "./crypto";

// ============================================================
//  MADDE 3 — Iki adimli dogrulama (TOTP)
//
//  otplib v13 kullaniliyor. v12'deki "authenticator" nesnesi
//  kaldirildi; artik islevsel ve ASENKRON bir API var.
//
//  Google Authenticator uyumlulugu icin varsayilanlar korunur:
//  sha1, 6 hane, 30 saniyelik periyot, padding'siz base32.
//  (SHA-1 burada gecerlidir: HMAC olarak kullanilir,
//   carpisma direncine dayanmaz.)
// ============================================================

export const TOTP_ISSUER = "(Telif)-ETicaret-Sitesi";

const PERIOD_SECONDS = 30;

/**
 * Saat kaymasina tolerans: ±30 saniye.
 *
 * Daha genis pencere (60, 90) kaba kuvvet yuzeyini orantili
 * buyutur — her ek adim saldirganin gecerli kod bulma
 * ihtimalini artirir. 30 saniye dengeli degerdir.
 */
const EPOCH_TOLERANCE = 30;

// ============================================================
//  KURULUM
// ============================================================

/**
 * Yeni bir TOTP secret'i uretir (base32, padding'siz).
 *
 * Donen secret HAM haldedir ve yalnizca kurulum ekraninda
 * kullanicinin gormesi icindir. DB'ye yazarken MUTLAKA
 * encryptSecret() ile sifrelenir.
 */
export function generateTotpSecret(): string {
  return generateSecret();
}

/**
 * QR kod icin otpauth:// adresi uretir.
 *
 * Bu adres secret'i ICERIR. Loglanmaz, hata mesajina konmaz,
 * URL parametresi olarak baska bir yere gonderilmez.
 * Yalnizca kurulum ekraninda QR olarak cizilir.
 */
export function buildTotpUri(email: string, secret: string): string {
  return generateURI({
    issuer: TOTP_ISSUER,
    label: email,
    secret,
  });
}

export function encryptSecret(secret: string): string {
  return encrypt(secret);
}

// ============================================================
//  DOGRULAMA
// ============================================================

export type TotpVerifyResult =
  | { valid: true; usedStep: number }
  | { valid: false };

/**
 * TOTP kodunu dogrular. v13'te verify ASENKRONDUR.
 *
 * lastUsedStep: TEKRAR OYNATMA (replay) koruması.
 * TOTP kodu 30 saniye gecerlidir. Bu sure icinde kodu ele
 * geciren biri (omuz surfing, kotu amacli tarayici eklentisi,
 * ortadaki adam) ayni kodu ikinci kez kullanabilir.
 * Kullanilan adim numarasini kaydedip tekrarini reddediyoruz.
 */
export async function verifyTotp(
  code: string,
  encryptedSecret: string,
  lastUsedStep: number | null,
): Promise<TotpVerifyResult> {
  // Girdiyi normalize et: kullanici bosluk veya tire koyabilir.
  const clean = code.replace(/[\s-]/g, "");

  // Bicim kontrolu once: gecersiz girdiyle kutuphaneyi
  // calistirmak gereksiz CPU harcar ve hata firlatir.
  if (!/^\d{6}$/.test(clean)) return { valid: false };

  let secret: string;
  try {
    secret = decrypt(encryptedSecret);
  } catch {
    // Cozme basarisiz — ENCRYPTION_KEY degismis veya veri bozuk.
    // Detay disariya sizmaz.
    return { valid: false };
  }

  try {
        const result = await verify({
      secret,
      token: clean,
      epochTolerance: EPOCH_TOLERANCE,
    });

    if (!result.valid) return { valid: false };

    // v13 TOTP dogrulamasinda eslesen epoch degerini doner.
    // Tip taniminda opsiyonel olabildigi icin guvenli okuyoruz;
    // yoksa simdiki zamana duseriz (replay koruması yine calisir,
    // yalnizca tolerans penceresindeki eski kod kabul edilebilir).
    const matched = (result as { epoch?: number }).epoch;

    const epoch =
      typeof matched === "number" ? matched : Math.floor(Date.now() / 1000);

    const usedStep = Math.floor(epoch / PERIOD_SECONDS);

    // Ayni veya daha eski bir adim tekrar kullanilamaz.
    if (lastUsedStep !== null && usedStep <= lastUsedStep) {
      return { valid: false };
    }

    return { valid: true, usedStep };
  } catch {
    // Kutuphane hata firlatabilir (gecersiz secret, kisa secret vb.)
    // MADDE 21: ic detay kullaniciya gitmez.
    return { valid: false };
  }
}

// ============================================================
//  YEDEK KODLARI
//
//  Telefonu kaybeden kullanici hesabina erisebilsin diye.
//  Yoksa tek cozum destek uzerinden manuel dogrulama olurdu —
//  bu da sosyal muhendislige acik bir kanal yaratir.
// ============================================================

const BACKUP_CODE_COUNT = 10;
const BACKUP_CODE_LENGTH = 10;

// Karisabilecek karakterler cikarildi: 0/O, 1/I/L.
// Kullanici elle yazarken hata yapmasin.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/**
 * Yedek kodlari uretir.
 *
 * Donen HAM kodlar yalnizca BIR KEZ gosterilir. DB'ye
 * hash'leri yazilir; kullanici kaybederse yenilerini
 * uretmekten baska yol yoktur.
 */
export function generateBackupCodes(): {
  plain: string[];
  hashed: string[];
} {
  const plain: string[] = [];

  for (let i = 0; i < BACKUP_CODE_COUNT; i++) {
    let code = "";
    // randomBytes kullaniyoruz — Math.random ongorulebilir.
    const bytes = randomBytes(BACKUP_CODE_LENGTH);
    for (let j = 0; j < BACKUP_CODE_LENGTH; j++) {
      code += ALPHABET[bytes[j] % ALPHABET.length];
    }
    // Okunabilirlik icin: ABCDE-FGHJK
    plain.push(`${code.slice(0, 5)}-${code.slice(5)}`);
  }

  return {
    plain,
    hashed: plain.map(hashBackupCode),
  };
}

/**
 * Yedek kodu dogrular ve kullanilan kodun (DB'deki) hash'ini doner.
 *
 * Cagiran taraf donen hash'i listeden CIKARMALIDIR —
 * her kod tek kullanimliktir.
 *
 * GERIYE DONUK: hem yeni (HMAC+pepper) hem eski (duz SHA-256)
 * hash bicimini kabul eder. Eski bir kod eslesirse cagiran
 * taraf yeni kod uretmeye tesvik edilmeli.
 */
export function verifyBackupCode(
  input: string,
  storedHashes: string[],
): { valid: boolean; usedHash?: string; legacy?: boolean } {
  const newBuf = Buffer.from(hashBackupCode(input), "hex");
  const legacyBuf = Buffer.from(hashBackupCodeLegacy(input), "hex");

  for (const stored of storedHashes) {
    const storedBuf = Buffer.from(stored, "hex");
    if (storedBuf.length !== newBuf.length) continue;

    // Sabit surede karsilastirma: normal esitlik ilk farkli
    // baytta durur ve gecen sure kac karakterin dogru oldugunu
    // ele verir.
    if (timingSafeEqual(storedBuf, newBuf)) {
      return { valid: true, usedHash: stored };
    }
    if (timingSafeEqual(storedBuf, legacyBuf)) {
      return { valid: true, usedHash: stored, legacy: true };
    }
  }

  return { valid: false };
}