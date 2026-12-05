import { config } from "dotenv";
import path from "node:path";
import { mkdir, writeFile } from "node:fs/promises";

// .env repo KOKUNDE. Script kokten de packages/db icinden de
// calistirilabilir; cwd degisir ama dosya konumu degismez.
config({ path: path.resolve(__dirname, "../../../.env") });

// ============================================================
//  JSON YEDEGI — pg_dump ALTERNATIFI
//
//  Sunucuda /root/telif-eticaret-backup.sh pg_dump ile fiziksel yedek
//  aliyor. Yerel gelistirme makinesinde pg_dump kurulu degil;
//  bu script Prisma Client uzerinden HER TABLONUN TUM
//  SATIRLARINI JSON olarak diske yazar. Byte-birebir bir
//  pg_dump degildir ama semadan bagimsizdir ve elle
//  (tek tek INSERT/create ile) geri yuklenebilir — migration
//  oncesi "bir sey ters giderse veri elimde" guvencesi icin
//  yeterlidir.
//
//  Sema degisikligi (migration) UYGULANMADAN ONCE calistirilir.
// ============================================================

const MODELS = [
  "user",
  "session",
  "verificationToken",
  "emailChangeRequest",
  "dataExportRequest",
  "address",
  "category",
  "brand",
  "collection",
  "product",
  "productCollection",
  "productVariant",
  "productImage",
  "cart",
  "cartItem",
  "order",
  "orderItem",
  "orderEvent",
  "payment",
  "refund",
  "stockReservation",
  "coupon",
  "couponUsage",
  "favorite",
  "backInStockAlert",
  "auditLog",
  "collectionSlide",
  "securityEvent",
  "siteSetting",
  "media",
] as const;

async function main() {
  const { prisma } = await import("../src/index");

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const outDir = path.resolve(__dirname, "../../../backups", stamp);
  await mkdir(outDir, { recursive: true });

  console.log(`Yedek klasoru: ${outDir}\n`);

  let totalRows = 0;

  for (const model of MODELS) {
    try {
      // Prisma delegate'leri kucuk harfle baslayan model adiyla erisilir.
      const delegate = (prisma as unknown as Record<string, { findMany: (args?: unknown) => Promise<unknown[]> }>)[
        model
      ];

      const rows = await delegate.findMany({});
      await writeFile(
        path.join(outDir, `${model}.json`),
        JSON.stringify(rows, (_key, value) =>
          typeof value === "bigint" ? value.toString() : value,
          2,
        ),
        "utf8",
      );
      totalRows += rows.length;
      console.log(`  ${model.padEnd(22)} ${rows.length} satir`);
    } catch (error) {
      console.error(`  ${model.padEnd(22)} HATA:`, error);
      throw error;
    }
  }

  console.log(`\nToplam ${totalRows} satir yedeklendi.`);
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error("[backup-json] Basarisiz:", error);
  process.exit(1);
});
