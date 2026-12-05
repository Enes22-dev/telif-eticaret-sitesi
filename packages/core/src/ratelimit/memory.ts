import type { RedisLike } from "./core";

// ============================================================
//  SADECE GELISTIRME ICIN
//
//  Bu limiter tek bir Node surecinin bellegi icinde calisir.
//  Serverless'ta her istek yeni bir ornek baslattigi icin
//  sayac surekli sifirlanir — production'da KORUMA SAGLAMAZ.
//  index.ts bu yuzden production'da hata firlatir.
// ============================================================

type Entry = { score: number; member: string };

export function createMemoryRedis(): RedisLike {
  const store = new Map<string, Entry[]>();
  const expiries = new Map<string, number>();

  function sweep(key: string): void {
    const exp = expiries.get(key);
    if (exp !== undefined && exp < Date.now()) {
      store.delete(key);
      expiries.delete(key);
    }
  }

  return {
    async zremrangebyscore(key, min, max) {
      sweep(key);
      const list = store.get(key) ?? [];
      const kept = list.filter((e) => e.score < min || e.score > max);
      store.set(key, kept);
      return list.length - kept.length;
    },

    async zcard(key) {
      sweep(key);
      return (store.get(key) ?? []).length;
    },

    async zadd(key, score, member) {
      sweep(key);
      const list = store.get(key) ?? [];
      list.push({ score, member });
      store.set(key, list);
      return 1;
    },

    async expire(key, seconds) {
      expiries.set(key, Date.now() + seconds * 1000);
      return 1;
    },

    async del(key) {
      const existed = store.delete(key);
      expiries.delete(key);
      return existed ? 1 : 0;
    },
  };
}