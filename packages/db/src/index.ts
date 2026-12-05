import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

// Uygulama calisma zamani POOLED adresi kullanir (port 6543).
// Migration ise DIRECT adresi kullanir — o prisma.config.ts icinde.
const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  // MADDE 5.3 / 21: hata mesaji baglanti adresini ICERMEZ.
  // Adres parolayi tasir; loga veya Sentry'ye dusmemeli.
  throw new Error("DATABASE_URL tanimli degil.");
}

const adapter = new PrismaPg({ connectionString });

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    // MADDE 5.3: production'da query loglama KAPALI.
    // Sorgu loglari parametre degerlerini icerir (e-posta, token vb.)
    log:
      process.env.NODE_ENV === "development"
        ? ["query", "warn", "error"]
        : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export * from "@prisma/client";