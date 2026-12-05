import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
} from "node:crypto";

// ============================================================
//  UYGULAMA KATMANI SIFRELEME
//
//  Neden gerekli: TOTP secret'i hash'lenemez. Hash tek yonlu
//  oldugu icin dogrulama yapamayiz — her seferinde secret'in
//  KENDISI lazim. Bu yuzden geri cevrilebilir sifreleme kullaniriz.
//
//  Sifre ile farki: sifreyi hicbir zaman geri okumayiz, sadece
//  "dogru mu" diye sorariz → bcrypt. TOTP secret'ini her
//  dogrulamada okumamiz gerekir → AES.
//
//  DB sizarsa: saldirganin elinde sifreli veri kalir.
//  Anahtar env'de, veritabaninda DEGIL.
// ============================================================

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12; // GCM icin onerilen uzunluk
const AUTH_TAG_LENGTH = 16;

/**
 * Sifreleme anahtarini env'den okur.
 *
 * ENCRYPTION_KEY uretimi:
 *   openssl rand -base64 32
 *
 * ANAHTAR KAYBEDILIRSE tum 2FA secret'lari cozulemez hale gelir;
 * kullanicilarin 2FA'yi yeniden kurmasi gerekir. Anahtar
 * yedeklenmeli ve SESSION_SECRET'tan FARKLI olmalidir —
 * biri sizarsa digeri hala korunmus kalir.
 */
function getKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;

  if (!raw) {
    throw new Error("ENCRYPTION_KEY tanimli degil.");
  }

  const key = Buffer.from(raw, "base64");

  if (key.length !== 32) {
    // MADDE 0: kisa anahtarla devam etmek yerine hata firlat.
    throw new Error(
      "ENCRYPTION_KEY 32 bayt olmali (openssl rand -base64 32).",
    );
  }

  return key;
}

/**
 * Metni sifreler.
 *
 * Cikti bicimi:  iv:authTag:ciphertext  (hepsi base64)
 *
 * IV her sifrelemede YENIDEN uretilir. Ayni IV'yi tekrar
 * kullanmak GCM'de felaketle sonuclanir: iki mesajin XOR'u
 * ele gecer ve anahtar akisi cozulebilir.
 */
export function encrypt(plaintext: string): string {
  const key = getKey();
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);

  // authTag butunlugu garanti eder: sifreli metin degistirilirse
  // cozme islemi hata verir, sessizce bozuk veri donmez.
  const authTag = cipher.getAuthTag();

  return [
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

/**
 * Sifreli metni cozer.
 *
 * Bicim bozuksa veya veri kurcalanmissa hata firlatir.
 * Cagiran taraf bu hatayi yakalayip generic mesaj donmeli —
 * "cozme basarisiz" detayi kullaniciya gitmemeli.
 */
export function decrypt(payload: string): string {
  const key = getKey();
  const parts = payload.split(":");

  if (parts.length !== 3) {
    throw new Error("Gecersiz sifreli veri bicimi.");
  }

  const [ivB64, tagB64, dataB64] = parts;

  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const encrypted = Buffer.from(dataB64, "base64");

  if (iv.length !== IV_LENGTH || authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error("Gecersiz sifreli veri bicimi.");
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  return Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]).toString("utf8");
}

/**
 * Yedek kodlari icin hash — HMAC-SHA256, ENCRYPTION_KEY'den
 * turetilen bir "pepper" ile anahtarlanir.
 *
 * NEDEN duz SHA-256 DEGIL:
 *   Yedek kod ~49 bit entropilidir (10 karakter, 30 karakterlik
 *   alfabe). DB sizar ama env sizmazsa, duz SHA-256 hash'ler
 *   offline GPU ile saatler icinde kirilabilir → 2FA baypas.
 *   HMAC anahtari (pepper) env'de oldugu icin, DB tek basina
 *   sizsa saldirgan hicbir sey yapamaz.
 *
 * NEDEN bcrypt DEGIL:
 *   Dogrulamada 10 kodun hepsi denenir; yavas hash bunu
 *   10 kat pahalilastirir. HMAC hem hizli hem de env
 *   sizmadan kirilamaz.
 *
 * GERIYE DONUK UYUMLULUK: eski kayitlarda duz SHA-256 hash
 * var. verifyBackupCode ikisini de dener (bkz. totp.ts).
 */
function backupCodePepper(): Buffer {
  // ENCRYPTION_KEY'den ayri bir baglam etiketiyle turetilir —
  // yeni bir env degiskeni gerekmez. Env guvendeyse pepper da guvende.
  return createHmac("sha256", getKey())
    .update("telif-eticaret:backup-code-pepper:v1")
    .digest();
}

/** Yeni (peppered) yedek kod hash'i. */
export function hashBackupCode(code: string): string {
  return createHmac("sha256", backupCodePepper())
    .update(code.replace(/[\s-]/g, "").toUpperCase())
    .digest("hex");
}

/**
 * ESKI (peppersiz) yedek kod hash'i.
 *
 * Yalnizca geriye donuk dogrulama icin — F-1 duzeltmesinden
 * once uretilmis kodlar bu bicimde saklanmis. Kullanici
 * yedek kodlarini yeniledikce eski hash'ler DB'den silinir.
 */
export function hashBackupCodeLegacy(code: string): string {
  return createHash("sha256")
    .update(code.replace(/[\s-]/g, "").toUpperCase())
    .digest("hex");
}