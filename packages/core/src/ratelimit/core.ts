// ============================================================
//  MADDE 11.1 — Rate limiting, Katman A (IP bazli)
//
//  TASINABILIRLIK: @upstash/ratelimit paketi Upstash'e ozgudur.
//  Onun yerine sliding window algoritmasini BIR KEZ yaziyoruz;
//  altta hangi Redis olursa olsun ayni sekilde calisiyor.
//  Hetzner'e gecerken yalnizca RATELIMIT_DRIVER degisecek.
// ============================================================

/**
 * Iki surucunun de karsiladigi minimum Redis arayuzu.
 * @upstash/redis ve ioredis bu komutlari ayni imzayla sunar.
 */
export interface RedisLike {
  zremrangebyscore(key: string, min: number, max: number): Promise<number>;
  zcard(key: string): Promise<number>;
  zadd(key: string, score: number, member: string): Promise<number>;
  expire(key: string, seconds: number): Promise<number>;
  del(key: string): Promise<number>;
}

export type RateLimitResult = {
  success: boolean;
  limit: number;
  remaining: number;
  /** Pencerenin sifirlanacagi an (ms cinsinden epoch). */
  resetAt: number;
};

export type RateLimitRule = {
  /** Pencere basina izin verilen istek sayisi. */
  limit: number;
  /** Pencere uzunlugu (ms). */
  windowMs: number;
  /** Redis anahtar oneki — kurallar birbirine karismasin. */
  prefix: string;
};

/**
 * Sliding window sayaci.
 *
 * Sabit pencere (fixed window) yerine kayan pencere kullaniyoruz:
 * sabit pencerede saldirgan pencere sinirinda iki kat istek
 * gonderebilir (00:59'da 10, 01:00'da 10 = 2 saniyede 20).
 * Kayan pencerede her istek kendi zaman damgasiyla tutulur.
 *
 * Sorted set icinde: score = zaman damgasi, member = benzersiz kimlik.
 */
export async function slidingWindow(
  redis: RedisLike,
  rule: RateLimitRule,
  identifier: string,
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowStart = now - rule.windowMs;
  const key = `${rule.prefix}:${identifier}`;

  // Pencere disinda kalan kayitlari temizle.
  await redis.zremrangebyscore(key, 0, windowStart);

  const count = await redis.zcard(key);

  if (count >= rule.limit) {
    return {
      success: false,
      limit: rule.limit,
      remaining: 0,
      resetAt: now + rule.windowMs,
    };
  }

  // Ayni milisaniyede gelen istekler ayni member'a sahip olmasin.
  const member = `${now}-${Math.random().toString(36).slice(2, 10)}`;
  await redis.zadd(key, now, member);

  // Anahtar sonsuza kadar yasamasin — pencere kadar TTL.
  await redis.expire(key, Math.ceil(rule.windowMs / 1000));

  return {
    success: true,
    limit: rule.limit,
    remaining: rule.limit - count - 1,
    resetAt: now + rule.windowMs,
  };
}

/**
 * Basarili girisin ardindan sayaci sifirlar.
 * Dogru sifreyi giren kullanici, onceki hatali denemeleri
 * yuzunden cezalandirilmaz.
 */
export async function resetLimit(
  redis: RedisLike,
  rule: RateLimitRule,
  identifier: string,
): Promise<void> {
  await redis.del(`${rule.prefix}:${identifier}`);
}

// ============================================================
//  KURAL TANIMLARI
//
//  Degerler bilincli olarak sikidir. Mesru kullanici bu
//  siniri normal kullanimda gormez.
// ============================================================

export const RULES = {

      /** Toplam gonderim tavani — hata dongusu veya kota tukenmesi. */
  emailGlobal: { limit: 500, windowMs: 60 * 60 * 1000, prefix: "rl:email:all" },

  /** Alici basina tavan — ayni adrese mail bombardimani. */
  emailRecipient: { limit: 10, windowMs: 60 * 60 * 1000, prefix: "rl:email:to" },

      /**
   * Toplam gonderim tavani.
   * Bir hata dongusu veya kotu niyetli tetikleme kotayi
   * tuketmesin. Bu sinir asilirsa gercek bir sorun vardir.
   */

  /** Giris denemesi — IP basina. DB kilidi (Katman B) ayrica calisir. */
  login: { limit: 10, windowMs: 10 * 60 * 1000, prefix: "rl:login" },

  /** Kayit — bot ile toplu hesap acmayi zorlastirir. */
  register: { limit: 5, windowMs: 60 * 60 * 1000, prefix: "rl:register" },

  /** Sifre sifirlama — e-posta bombardimanini onler. */
  passwordReset: { limit: 3, windowMs: 60 * 60 * 1000, prefix: "rl:pwreset" },

  /** E-posta dogrulama tekrar gonderimi. */
  emailVerify: { limit: 5, windowMs: 60 * 60 * 1000, prefix: "rl:emailverify" },

  /** 2FA kod denemesi — TOTP kaba kuvvetine karsi. */
  twoFactor: { limit: 5, windowMs: 5 * 60 * 1000, prefix: "rl:2fa" },

  /** Kupon denemesi — MADDE 15.4, gecerli kod kesfini engeller. */
  coupon: { limit: 10, windowMs: 10 * 60 * 1000, prefix: "rl:coupon" },

  /** Uyeliksiz siparis takibi — MADDE 16.1, enumeration'a karsi. */
  orderTrack: { limit: 10, windowMs: 10 * 60 * 1000, prefix: "rl:ordertrack" },

  /** KVKK veri indirme — MADDE 15.1. */
  dataExport: {
    limit: 2,
    windowMs: 30 * 24 * 60 * 60 * 1000,
    prefix: "rl:dataexport",
  },

  /**
   * Medya yukleme — yonetici basina.
   *
   * Yonetici oturumu gerektiren bir islem oldugu icin kotuye
   * kullanim riski dusuk. Buradaki amac farkli: her yukleme
   * sunucuda sharp ile yeniden kodlama yapar (CPU + bellek).
   * Ele gecmis bir oturum ya da bozuk bir toplu yukleme
   * dongusu, sunucuyu kilitlemeden once bu tavana carpar.
   */
  mediaUpload: { limit: 120, windowMs: 10 * 60 * 1000, prefix: "rl:media" },

  /** Genel API tavani. */
  api: { limit: 100, windowMs: 60 * 1000, prefix: "rl:api" },
} as const satisfies Record<string, RateLimitRule>;

export type RuleName = keyof typeof RULES;