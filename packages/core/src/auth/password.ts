import { hash, compare } from "bcryptjs";

// ============================================================
//  MADDE 3 — Sifre saklama
//  bcrypt, cost factor 12. SHA/MD5 gibi hizli hash'ler YASAK:
//  GPU ile saniyede milyarlarca deneme yapilabilir.
// ============================================================

const BCRYPT_COST = 12;

/**
 * Sifreyi hash'ler. Sonuc su formattadir:
 *   $2b$12$<22 karakter salt><31 karakter hash>
 * Salt hash'in icindedir — ayrica saklamaya gerek yoktur.
 */
export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, BCRYPT_COST);
}

/**
 * Girilen sifreyi DB'deki hash ile karsilastirir.
 * Sistem "sifre neydi" sorusunu SORMAZ, "bu sifre dogru mu" sorusunu sorar.
 */
export async function verifyPassword(
  plain: string,
  hashValue: string,
): Promise<boolean> {
  return compare(plain, hashValue);
}

// ============================================================
//  TIMING ATTACK KORUMASI
//
//  Kullanici bulunamadiginda hemen "false" donersek, cevap
//  suresi bcrypt calisan duruma gore belirgin sekilde kisa olur.
//  Saldirgan bu farki olcerek hangi e-postalarin kayitli
//  oldugunu cikarabilir — Madde 3'teki generic hata mesaji
//  tek basina yeterli olmaz.
//
//  Cozum: kullanici yoksa da bcrypt'i sahte bir hash'e karsi
//  calistiririz. Iki durumun suresi ayni olur.
// ============================================================

/**
 * Gecerli bir bcrypt hash'i, ama hicbir sifreyle eslesmez.
 * "asla-eslesmeyecek-deger" metninin cost 12 hash'i.
 */
const DUMMY_HASH =
  "$2b$12$K8pQxZ3vN7mYwL2hJ9tRdOxF5cV1aB6nS4uE0gH8iP7jT3kM9lWqC";

/**
 * Kullanici bulunamadiginda cagirilir. Donen deger her zaman false'tur;
 * amac sonucu degil, gecen sureyi esitlemektir.
 */
export async function fakePasswordCheck(plain: string): Promise<false> {
  await compare(plain, DUMMY_HASH);
  return false;
}

// ============================================================
//  SIFRE POLITIKASI
// ============================================================

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/**
 * Uzunluk sinirinin ust ucu onemli: bcrypt 72 BYTE'tan sonrasini
 * yok sayar. Ayrica cok uzun girdi gereksiz CPU harcatir (DoS).
 * Zod semasi bu degerleri kullanacak.
 */
export function isPasswordLengthValid(plain: string): boolean {
  return (
    plain.length >= PASSWORD_MIN_LENGTH && plain.length <= PASSWORD_MAX_LENGTH
  );
}