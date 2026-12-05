import { config } from "dotenv";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";

// .env ONCE yuklenmeli — bkz. create-superadmin.ts'deki ayni not.
config({ path: path.resolve(__dirname, "../../../.env") });

// ============================================================
//  E-POSTAYA GORE HESAP SILME (KVKK ANONIMLESTIRME) — CLI
//
//  Web'deki "Hesabımı sil" (apps/web/app/hesabim/gizlilik/actions.ts
//  -> deleteAccountAction) ile AYNI islemi yapar: hesap FIZIKSEL
//  silinmez, kisisel alanlar temizlenir (ANONIMLESTIRME). Siparis
//  ve fatura kayitlari yasal sure boyunca kalir ama kisiye
//  baglanamaz hale gelir.
//
//  Bu script SADECE yonetici tarafindan, elle, tek seferlik
//  calistirilir. Production'a deploy edilmez, HTTP ile
//  erisilemez.
//
//  GUVENLIK ONLEMLERI (self-service akisla aynı):
//    - Yonetici hesaplari (ADMIN/SUPER_ADMIN) bu yoldan SILINMEZ.
//    - Devam eden siparisi olan hesap SILINMEZ (kargo adresi
//      gerekli); bu hesaplar atlanir, listede bildirilir.
//    - Islem her hesap icin AYRI transaction'da yapilir: biri
//      hata verirse digerleri etkilenmez.
//
//  Kullanim:
//    npx tsx packages/core/scripts/delete-users-by-email.ts \
//      adres1@ornek.com adres2@ornek.com ...
//
//  Bu script packages/db DEGIL packages/core icinde yasar:
//  getStorage/revokeAllUserSessions core'un kendi modulleridir;
//  db'nin core'a bagimli olmasi (tersi degil) DONGUSEL bagimlilik
//  yaratirdi.
// ============================================================

const ACTIVE_ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID",
  "PREPARING",
  "SHIPPED",
  "CANCEL_REQUESTED",
  "REFUND_REQUESTED",
] as const;

async function main() {
  const emails = process.argv
    .slice(2)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);

  if (emails.length === 0) {
    console.error(
      "Kullanim: npx tsx packages/core/scripts/delete-users-by-email.ts <eposta1> <eposta2> ...",
    );
    process.exit(1);
  }

  // Prisma @telif-eticaret/db'den, depolama/oturum yardimcilari BU paketin
  // (core) kendi modullerinden — hepsi .env yuklendikten SONRA
  // ice aktarilir.
  const { prisma } = await import("@telif-eticaret/db");
  const { getStorage } = await import("../src/storage/index");
  const { revokeAllUserSessions } = await import("../src/auth/session");

  function describeTarget(): string {
    const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "";
    try {
      const parsed = new URL(url);
      return `${parsed.hostname}${parsed.pathname}`;
    } catch {
      return "(bilinmeyen)";
    }
  }

  console.log("\n=== TELIF_ETICARET — E-postaya gore hesap silme (anonimlestirme) ===\n");
  console.log(`Hedef veritabani : ${describeTarget()}`);
  console.log(`Silinecek adres sayisi: ${emails.length}\n`);
  emails.forEach((e, i) => console.log(`  ${i + 1}. ${e}`));

  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const confirm = await rl.question(
    "\nBu hesaplar KALICI OLARAK anonimlestirilsin mi? (evet/hayir): ",
  );
  rl.close();

  if (confirm.trim().toLowerCase() !== "evet") {
    console.log("Iptal edildi.");
    await prisma.$disconnect();
    return;
  }

  const storage = await getStorage();

  for (const email of emails) {
    console.log(`\n--- ${email} ---`);

    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, role: true, isAnonymized: true },
    });

    if (!user) {
      console.log("  Atlandi: boyle bir hesap yok.");
      continue;
    }

    if (user.isAnonymized) {
      console.log("  Atlandi: hesap zaten anonimlestirilmis.");
      continue;
    }

    // Yonetici hesaplari bu yoldan silinmez — MADDE 10.
    if (user.role !== "USER") {
      console.log(`  Atlandi: bu hesap ${user.role} rolunde, yonetici hesabi bu script ile silinmez.`);
      continue;
    }

    const activeOrders = await prisma.order.count({
      where: { userId: user.id, status: { in: [...ACTIVE_ORDER_STATUSES] } },
    });

    if (activeOrders > 0) {
      console.log(`  Atlandi: devam eden ${activeOrders} siparisi var. Once tamamlanmasi/iptali beklenmeli.`);
      continue;
    }

    try {
      // A-2 — veri disa aktarim dosyalarini FIZIKSEL olarak once
      // sil (bkz. web'deki ayni yorum). Storage silme DB
      // transaction'inin DISINDA yapilir.
      const exportFiles = await prisma.dataExportRequest.findMany({
        where: { userId: user.id, fileKey: { not: null } },
        select: { fileKey: true },
      });
      for (const f of exportFiles) {
        if (f.fileKey) {
          await storage.delete(f.fileKey, true).catch(() => {});
        }
      }

      const anonId = randomBytes(12).toString("hex");

      await prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: {
            email: `silinmis-${anonId}@anonim.local`,
            fullName: "Silinmis Kullanici",
            phone: "0000000000",
            passwordHash: `deleted-${anonId}`,
            emailVerified: null,
            twoFactorEnabled: false,
            twoFactorSecret: null,
            twoFactorBackupCodes: [],
            twoFactorLastUsedStep: null,
            marketingEmailConsent: false,
            marketingSmsConsent: false,
            isAnonymized: true,
            anonymizedAt: new Date(),
          },
        });

        await tx.address.deleteMany({ where: { userId: user.id } });
        await tx.favorite.deleteMany({ where: { userId: user.id } });
        await tx.backInStockAlert.deleteMany({ where: { userId: user.id } });
        await tx.verificationToken.deleteMany({ where: { userId: user.id } });
        await tx.emailChangeRequest.deleteMany({ where: { userId: user.id } });
        await tx.cartItem.deleteMany({ where: { cart: { userId: user.id } } });

        await tx.dataExportRequest.updateMany({
          where: { userId: user.id },
          data: { expiresAt: new Date(), fileKey: null },
        });
      });

      await revokeAllUserSessions(user.id);

      await prisma.auditLog.create({
        data: {
          actorId: null,
          action: "ACCOUNT_DELETED",
          entityType: "User",
          entityId: user.id,
          newValue: { via: "delete-users-by-email script" },
          ipAddress: "cli",
          userAgent: "delete-users-by-email-script",
        },
      });

      console.log("  Anonimlestirildi.");
    } catch (error) {
      console.error(
        "  Hata:",
        error instanceof Error ? error.message : "bilinmeyen hata",
      );
    }
  }

  console.log("\nBitti.\n");
  await prisma.$disconnect();
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
