import { config } from "dotenv";
import path from "node:path";

// .env ONCE yuklenmeli — bkz. delete-users-by-email.ts'deki ayni not.
config({ path: path.resolve(__dirname, "../../../.env") });

// ============================================================
//  MEVCUT TC KIMLIK KAYITLARINI SIFRELE — TEK SEFERLIK GOC
//
//  Order.invoiceTcKimlik alani ARTIK yeni siparislerde
//  AES-256-GCM ile sifreli yaziliyor (bkz. order/create.ts).
//  Ama bu degisiklikten ONCE olusturulmus siparislerde alan
//  hala DUZ METIN. Bu script onlari TEK TEK bulup sifreler.
//
//  GUVENLI TEKRAR CALISTIRMA: her kayit once decrypt() ile
//  denenir — zaten sifreliyse (bicim uyusuyorsa) ATLANIR,
//  cift sifreleme olmaz. Script birden fazla kez calistirilabilir.
//
//  Bu script SADECE yonetici tarafindan, elle, tek seferlik
//  calistirilir. Production'a deploy edilmez.
//
//  Kullanim:
//    npx tsx packages/core/scripts/encrypt-existing-tckimlik.ts
// ============================================================

async function main() {
  const { prisma } = await import("@telif-eticaret/db");
  const { encrypt, decrypt } = await import("../src/auth/crypto");

  console.log("\n=== TELIF_ETICARET — Mevcut TC kimlik kayitlarini sifreleme ===\n");

  const orders = await prisma.order.findMany({
    where: { invoiceTcKimlik: { not: null } },
    select: { id: true, orderNumber: true, invoiceTcKimlik: true },
  });

  console.log(`İncelenecek sipariş sayısı: ${orders.length}\n`);

  let encrypted = 0;
  let alreadyEncrypted = 0;
  let skipped = 0;

  for (const order of orders) {
    const value = order.invoiceTcKimlik;
    if (!value) {
      skipped++;
      continue;
    }

    // Zaten sifreli mi? decrypt basariliysa DOKUNMA.
    try {
      decrypt(value);
      alreadyEncrypted++;
      continue;
    } catch {
      // decrypt basarisiz — duz metin demektir, sifrelenecek.
    }

    try {
      await prisma.order.update({
        where: { id: order.id },
        data: { invoiceTcKimlik: encrypt(value) },
      });
      encrypted++;
      console.log(`  ${order.orderNumber}: şifrelendi.`);
    } catch (error) {
      console.error(
        `  ${order.orderNumber}: HATA —`,
        error instanceof Error ? error.message : "bilinmeyen hata",
      );
    }
  }

  console.log(
    `\nBitti. Şifrelendi: ${encrypted} · Zaten şifreliydi: ${alreadyEncrypted} · Atlandı (boş): ${skipped}\n`,
  );

  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
