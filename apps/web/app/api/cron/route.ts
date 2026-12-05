import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@telif-eticaret/db";
import {
  releaseExpiredReservations,
  processPendingOrderEmails,
  cleanupExpiredSessions,
  sendAbandonedCartReminders,
  sendBackInStockNotifications,
  sendLowBackupCodeWarnings,
  cleanupOrphanedFiles,
  logSecurityEvent,
  getClientIp,
} from "@telif-eticaret/core";

// ============================================================
//  ZAMANLANMIS ISLER — MADDE 13.2
//
//  Bu uc internete aciktir. Kimlik dogrulamasi CRON_SECRET
//  ile yapilir: sirri bilmeyen kimse isleri tetikleyemez.
//
//  Neden korumali olmali:
//    - Isler pahalidir; surekli tetiklenirse DoS aracina doner
//    - releaseExpiredReservations STOK degistirir
//    - E-posta gonderimi kota tuketir
//
//  Tetikleme:
//    Vercel  → vercel.json "crons" tanimi
//    VDS     → crontab + curl
//    Yerel   → curl -H "Authorization: Bearer <CRON_SECRET>" ...
// ============================================================

/**
 * Cron sirrini SABIT SUREDE dogrular.
 *
 * Normal string esitligi ilk farkli karakterde durur ve
 * gecen sure kac karakterin dogru oldugunu ele verir.
 */
function verifyCronSecret(request: Request): boolean {
  const secret = process.env.CRON_SECRET;

  // MADDE 0 — Sir tanimli degilse is CALISTIRILMAZ.
  // "Yapilandirma eksik, o zaman herkese acalim" kabul edilemez.
  if (!secret) {
    console.error("[cron] CRON_SECRET tanimli degil.");
    return false;
  }

  const header = request.headers.get("authorization") ?? "";
  const provided = header.replace(/^Bearer\s+/i, "");

  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(secret, "utf8");

  if (a.length !== b.length) return false;

  return timingSafeEqual(a, b);
}

type JobResult = { name: string; ok: boolean; detail: string };

export async function GET(request: Request): Promise<Response> {
  if (!verifyCronSecret(request)) {
    await logSecurityEvent({
      type: "UNAUTHORIZED_ACCESS",
      ipAddress: await getClientIp(),
      detail: "Yetkisiz cron tetikleme denemesi",
    });
    // 404 doner: ucun VARLIGI bile sizmasin.
    return new NextResponse("Not Found", { status: 404 });
  }

  const results: JobResult[] = [];

  // ----------------------------------------------------------
  //  1. SURESI DOLAN STOK REZERVASYONLARI
  //
  //  EN KRITIK IS. Calismazsa odemeye baslayip yarida birakan
  //  kullanicilarin bloke ettigi stok geri gelmez; stok yavas
  //  yavas tukenir ve satis durur.
  // ----------------------------------------------------------
  try {
    const released = await releaseExpiredReservations();

    // Rezervasyonu dusen siparisler iptal edilir.
    for (const orderId of released.orders) {
      await prisma.order.updateMany({
        where: { id: orderId, status: "PENDING_PAYMENT" },
        data: {
          status: "CANCELLED",
          paymentStatus: "FAILED",
          cancelledAt: new Date(),
          cancelReason: "Odeme suresi doldu",
        },
      });
    }

    results.push({
      name: "stok-rezervasyon",
      ok: true,
      detail: `${released.released} rezervasyon serbest, ${released.orders.length} siparis iptal`,
    });
  } catch (error) {
    console.error("[cron] Rezervasyon temizligi hatasi:", error);
    results.push({ name: "stok-rezervasyon", ok: false, detail: "hata" });
  }

  // ----------------------------------------------------------
  //  2. BEKLEYEN SIPARIS E-POSTALARI
  //
  //  Durum degisirken dogrudan gonderim basarisiz olduysa
  //  (SMTP gecici olarak erisilemezse) bu is acigi kapatir.
  // ----------------------------------------------------------
  try {
    const sent = await processPendingOrderEmails();
    results.push({
      name: "siparis-epostalari",
      ok: true,
      detail: `${sent} e-posta gonderildi`,
    });
  } catch (error) {
    console.error("[cron] E-posta kuyrugu hatasi:", error);
    results.push({ name: "siparis-epostalari", ok: false, detail: "hata" });
  }

  // ----------------------------------------------------------
  //  3. SURESI DOLAN OTURUMLAR
  // ----------------------------------------------------------
  try {
    const deleted = await cleanupExpiredSessions();
    results.push({
      name: "oturum-temizligi",
      ok: true,
      detail: `${deleted} oturum silindi`,
    });
  } catch (error) {
    console.error("[cron] Oturum temizligi hatasi:", error);
    results.push({ name: "oturum-temizligi", ok: false, detail: "hata" });
  }

  // ----------------------------------------------------------
  //  4. SURESI DOLAN TOKEN'LAR
  //
  //  Kullanilmis veya suresi gecmis dogrulama token'lari
  //  tabloda birikmesin.
  // ----------------------------------------------------------
  try {
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [tokens, emailChanges] = await Promise.all([
      prisma.verificationToken.deleteMany({
        where: {
          OR: [{ expiresAt: { lt: cutoff } }, { usedAt: { lt: cutoff } }],
        },
      }),
      prisma.emailChangeRequest.deleteMany({
        where: { expiresAt: { lt: cutoff } },
      }),
    ]);

    results.push({
      name: "token-temizligi",
      ok: true,
      detail: `${tokens.count} token, ${emailChanges.count} e-posta talebi`,
    });
  } catch (error) {
    console.error("[cron] Token temizligi hatasi:", error);
    results.push({ name: "token-temizligi", ok: false, detail: "hata" });
  }

  // ----------------------------------------------------------
  //  5. BILDIRIM ISLERI
  //
  //  Terk edilmis sepet, "stoga geldi", yedek kod uyarisi ve
  //  depolama temizligi paralel calisir.
  //
  //  NOT: IYS izin kontrolu her fonksiyonun KENDI sorgusunda
  //  yapilir; burada ek kontrol yok.
  //
  //  Depolama temizligi de burada: suresi dolan veri disa
  //  aktarim dosyalari (MADDE 15.1) fiziksel olarak silinir.
  // ----------------------------------------------------------
  try {
    const [carts, stock, backupCodes, cleanup] = await Promise.all([
      sendAbandonedCartReminders(),
      sendBackInStockNotifications(),
      sendLowBackupCodeWarnings(),
      cleanupOrphanedFiles(),
    ]);

    results.push({
      name: "bildirimler",
      ok: true,
      detail: `sepet:${carts} stok:${stock} yedek-kod:${backupCodes} temizlik:${cleanup.exports}`,
    });

    if (cleanup.errors > 0) {
      console.warn(
        `[cron] ${cleanup.errors} dosya silinemedi — depolama yapilandirmasini kontrol edin.`,
      );
    }
  } catch (error) {
    console.error("[cron] Bildirim isleri hatasi:", error);
    results.push({ name: "bildirimler", ok: false, detail: "hata" });
  }

  // ----------------------------------------------------------
  //  SONUC
  // ----------------------------------------------------------
  const failed = results.filter((r) => !r.ok);

  if (failed.length > 0) {
    // Basarisiz is bir uyari sinyalidir. Sentry kurulunca
    // burasi alarm uretmeli — ozellikle stok-rezervasyon.
    console.error(
      "[cron] Basarisiz isler:",
      failed.map((f) => f.name).join(", "),
    );
  }

  return NextResponse.json({
    ranAt: new Date().toISOString(),
    results,
  });
}

/** POST kabul edilmez — bu uc yalnizca zamanlanmis GET'tir. */
export async function POST(): Promise<Response> {
  return new NextResponse("Method Not Allowed", { status: 405 });
}