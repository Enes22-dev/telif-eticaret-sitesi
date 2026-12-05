import { prisma } from "@telif-eticaret/db";

// ============================================================
//  MADDE 11.1 — Rate limiting, Katman B (hesap bazli)
//
//  Katman A (Redis) IP basina calisir. Saldirgan IP degistirebilir
//  (proxy, botnet, mobil ag). Bu katman hesabin KENDISINI korur:
//  hangi IP'den gelirse gelsin 5 basarisiz deneme = 30 dakika kilit.
//
//  Redis tamamen dusse bile bu katman calismaya devam eder.
// ============================================================

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 30 * 60 * 1000;

export type LockStatus = {
  locked: boolean;
  until: Date | null;
  remainingMs: number;
};

/**
 * Hesabin kilitli olup olmadigini soyler.
 * Kilit suresi dolmussa otomatik olarak "acik" doner —
 * ayrica temizleme isi gerekmez.
 */
export function evaluateLock(lockedUntil: Date | null): LockStatus {
  if (!lockedUntil) {
    return { locked: false, until: null, remainingMs: 0 };
  }

  const remainingMs = lockedUntil.getTime() - Date.now();

  if (remainingMs <= 0) {
    return { locked: false, until: null, remainingMs: 0 };
  }

  return { locked: true, until: lockedUntil, remainingMs };
}

/**
 * Basarisiz giris denemesini kaydeder.
 *
 * ATOMIK ARTIRMA onemli: es zamanli 5 istek gelirse
 * "oku, 1 ekle, yaz" deseni sayaci 1'de birakabilir.
 * Prisma'nin { increment: 1 } ifadesi DB seviyesinde
 * UPDATE ... SET x = x + 1 uretir — yaris kosulu olmaz.
 */
export async function recordFailedLogin(userId: string): Promise<LockStatus> {
  const user = await prisma.user.update({
    where: { id: userId },
    data: { failedLoginAttempts: { increment: 1 } },
    select: { failedLoginAttempts: true, lockedUntil: true },
  });

  // Esik asildiysa kilitle.
  if (user.failedLoginAttempts >= MAX_FAILED_ATTEMPTS) {
    const until = new Date(Date.now() + LOCKOUT_DURATION_MS);

    await prisma.user.update({
      where: { id: userId },
      data: {
        lockedUntil: until,
        // Sayaci sifirla: kilit acildiginda kullanici temiz
        // baslasin, yoksa tek hatali denemede tekrar kilitlenir.
        failedLoginAttempts: 0,
      },
    });

    return { locked: true, until, remainingMs: LOCKOUT_DURATION_MS };
  }

  return evaluateLock(user.lockedUntil);
}

/**
 * Basarili giristen sonra sayaci ve kilidi temizler.
 *
 * updateMany kullaniliyor: kayit yoksa hata firlatmaz.
 * Ayrica gereksiz yazma yapmamak icin kosul konabilirdi,
 * ancak bu islem giriste bir kez calisiyor — maliyeti onemsiz.
 */
export async function clearFailedLogins(userId: string): Promise<void> {
  await prisma.user.updateMany({
    where: { id: userId },
    data: { failedLoginAttempts: 0, lockedUntil: null },
  });
}

/** Kalan sureyi kullaniciya gosterilecek metne cevirir. */
export function formatLockRemaining(remainingMs: number): string {
  const minutes = Math.ceil(remainingMs / 60000);
  return `${minutes} dakika`;
}