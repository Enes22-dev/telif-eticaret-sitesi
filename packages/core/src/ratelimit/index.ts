import {
  slidingWindow,
  resetLimit,
  RULES,
  type RedisLike,
  type RateLimitResult,
  type RuleName,
} from "./core";

// ============================================================
//  SURUCU SECIMI — MADDE 11.1
//
//  RATELIMIT_DRIVER:
//    "upstash" → Vercel + Upstash Redis (su anki kurulum)
//    "redis"   → Hetzner VDS, ayni sunucuda Redis
//    (dev)     → surucu tanimsizsa bellek ici, SADECE gelistirme
// ============================================================

let clientPromise: Promise<RedisLike> | null = null;

async function getRedis(): Promise<RedisLike> {
  if (clientPromise) return clientPromise;

  const driver =
    process.env.RATELIMIT_DRIVER ??
    (process.env.UPSTASH_REDIS_REST_URL ? "upstash" : "memory");

  // MADDE 0: production'da rate limit SESSIZCE devre disi kalamaz.
  // Yapilandirma eksikse uygulama acilmali degil.
  if (driver === "memory" && process.env.NODE_ENV === "production") {
    throw new Error(
      "Rate limit surucusu yapilandirilmamis. Production'da bellek ici " +
        "limiter kullanilamaz: her serverless ornegi kendi sayacini tutar " +
        "ve koruma fiilen calismaz.",
    );
  }

  clientPromise = (async (): Promise<RedisLike> => {
    if (driver === "upstash") {
      const { Redis } = await import("@upstash/redis");
      const redis = Redis.fromEnv();
      return redis as unknown as RedisLike;
    }

    if (driver === "redis") {
      // ioredis CommonJS'tir; dinamik import'ta default cikarimi
      // ortama gore degisebilir. Iki olasiligi da karsiliyoruz.
      const mod = await import("ioredis");
      const IORedis = (mod as { default?: unknown }).default ?? mod;
      const redis = new (IORedis as new (url: string) => unknown)(
        process.env.REDIS_URL!,
      );
      return redis as RedisLike;
    }

    const { createMemoryRedis } = await import("./memory");
    console.warn(
      "[ratelimit] Bellek ici limiter kullaniliyor. Yalnizca gelistirme icindir.",
    );
    return createMemoryRedis();
  })();

  return clientPromise;
}

/**
 * Bir kurali uygular.
 *
 * failOpen: Redis erisilemezse ne olacagini belirler.
 *   false (varsayilan) → istek REDDEDILIR. Guvenlik onceliklidir.
 *   true  → istek gecer. Yalnizca kritik olmayan uclarda.
 *
 * NOT: Giris akisinda failOpen=false olsa bile kullanici tamamen
 * disarida kalmaz; DB kilidi (Katman B) bagimsiz calisir.
 */
export async function checkRateLimit(
  ruleName: RuleName,
  identifier: string,
  options: { failOpen?: boolean } = {},
): Promise<RateLimitResult> {
  const rule = RULES[ruleName];

  try {
    const redis = await getRedis();
    return await slidingWindow(redis, rule, identifier);
  } catch (error) {
    // MADDE 21: hata detayi kullaniciya gitmez, sunucuya loglanir.
    console.error("[ratelimit] Redis erisilemedi:", error);

    if (options.failOpen) {
      return {
        success: true,
        limit: rule.limit,
        remaining: rule.limit,
        resetAt: Date.now() + rule.windowMs,
      };
    }

    return {
      success: false,
      limit: rule.limit,
      remaining: 0,
      resetAt: Date.now() + rule.windowMs,
    };
  }
}

/** Basarili islem sonrasi sayaci sifirlar. */
export async function clearRateLimit(
  ruleName: RuleName,
  identifier: string,
): Promise<void> {
  try {
    const redis = await getRedis();
    await resetLimit(redis, RULES[ruleName], identifier);
  } catch {
    // Sifirlama basarisiz olsa da islem akisini kesme.
  }
}

export { RULES } from "./core";
export type { RateLimitResult, RuleName } from "./core";