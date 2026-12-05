import { NextResponse } from "next/server";
import { prisma } from "@telif-eticaret/db";
import {
  verifyCallback,
  is3DSAuthenticated,
  complete3DS,
  commitReservation,
  releaseReservation,
  releaseCoupon,
  logSecurityEvent,
  getClientIp,
  getUserAgent,
} from "@telif-eticaret/core";
import { isLocale, localePrefix } from "@/i18n/config";

// ============================================================
//  3D SECURE CALLBACK — MADDE 4.2
//
//  Banka, 3DS dogrulamasi bittiginde kullanicinin tarayicisini
//  bu adrese POST ile yonlendirir.
//
//  KRITIK: Bu istek KULLANICININ TARAYICISI uzerinden gelir.
//  Icerigi tamamen kullanici kontrolundedir. Imza dogrulanmadan
//  hicbir alanina guvenilmez — biri "status=success" yazip
//  odeme yapmadan siparis onaylatabilir.
//
//  Dogrulama sirasi:
//    1. Imza dogrula (HMAC-SHA256)
//    2. mdStatus === "1" mi?
//    3. iyzico'ya SORARAK odemeyi tamamla
//    4. Cekilen tutar bizim tutarimizla ESLESIYOR mu?
//
//  Adim 3 ozellikle onemli: callback'te "basarili" yazmasi
//  paranin cekildigi anlamina GELMEZ. Kesin bilgi yalnizca
//  iyzico'ya yapilan sunucu-sunucu cagrisindan gelir.
// ============================================================

export async function POST(request: Request): Promise<Response> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // Musterinin dili: odeme baslatilirken callbackUrl'e ?lang=xx
  // olarak eklenir (bkz. odeme/actions.ts). Yalnizca izinli
  // dil kodlari kabul edilir — adres onekinden ibaret, acik
  // yonlendirme (open redirect) riski yok.
  const lang = new URL(request.url).searchParams.get("lang") ?? "";
  const appUrl =
    (process.env.NEXT_PUBLIC_APP_URL ?? "") +
    (isLocale(lang) ? localePrefix(lang) : "");

  const fail = (orderNumber?: string) =>
    NextResponse.redirect(
      `${appUrl}/odeme/basarisiz${orderNumber ? `?siparis=${orderNumber}` : ""}`,
      { status: 303 },
    );

  try {
    const form = await request.formData();

    const payload = {
      status: String(form.get("status") ?? ""),
      paymentId: String(form.get("paymentId") ?? ""),
      conversationId: String(form.get("conversationId") ?? ""),
      conversationData: String(form.get("conversationData") ?? ""),
      mdStatus: String(form.get("mdStatus") ?? ""),
      signature: String(form.get("signature") ?? ""),
    };

    // --- 1. IMZA ---
    if (!verifyCallback(payload)) {
      // Bu ciddi bir olaydir: ya saldiri girisimi var ya da
      // yapilandirma bozuk. Her iki durumda da islenmez.
      await logSecurityEvent({
        type: "PAYMENT_EVENT",
        ipAddress: ip,
        userAgent,
        detail: `CALLBACK IMZASI DOGRULANAMADI — conversationId: ${payload.conversationId}`,
      });
      return fail();
    }

    // Siparisi conversationId (= orderNumber) ile buluyoruz.
    const order = await prisma.order.findUnique({
      where: { orderNumber: payload.conversationId },
      select: {
        id: true,
        orderNumber: true,
        userId: true,
        status: true,
        grandTotal: true,
        couponId: true,
        notes: true,
        payments: {
          select: { id: true, status: true, providerPaymentId: true },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });

    if (!order) {
      await logSecurityEvent({
        type: "PAYMENT_EVENT",
        ipAddress: ip,
        userAgent,
        detail: `Callback: siparis bulunamadi — ${payload.conversationId}`,
      });
      return fail();
    }

    // TEKRAR ISLEME KORUMASI.
    // Ayni callback iki kez gelirse (kullanici geri tusu,
    // ag tekrari) siparis ikinci kez islenmemeli.
    if (order.status !== "PENDING_PAYMENT") {
      return NextResponse.redirect(
        `${appUrl}/siparis/${order.orderNumber}`,
        { status: 303 },
      );
    }

    // --- 2. 3DS DOGRULAMA SONUCU ---
    if (!is3DSAuthenticated(payload.mdStatus)) {
      await handleFailure(order, `3DS basarisiz — mdStatus: ${payload.mdStatus}`);
      await logSecurityEvent({
        type: "PAYMENT_EVENT",
        userId: order.userId,
        ipAddress: ip,
        userAgent,
        detail: `3DS dogrulanamadi — siparis ${order.orderNumber}, mdStatus ${payload.mdStatus}`,
      });
      return fail(order.orderNumber);
    }

    // --- 3. ODEMEYI TAMAMLA (sunucu-sunucu) ---
    // Bu cagri PARAYI CEKER ve kesin sonucu doner.
    const result = await complete3DS(payload.paymentId, payload.conversationId);

    if (!result.ok) {
      await handleFailure(order, `Odeme tamamlanamadi: ${result.errorCode ?? "-"}`);
      await logSecurityEvent({
        type: "PAYMENT_EVENT",
        userId: order.userId,
        ipAddress: ip,
        userAgent,
        detail: `Odeme tamamlanamadi — siparis ${order.orderNumber}`,
      });
      return fail(order.orderNumber);
    }

    // --- 4. TUTAR DOGRULAMA ---
    // Cekilen tutar bizim hesapladigimizla ESLESMELI.
    // Eslesmiyorsa bir sey ciddi sekilde yanlis: siparis
    // onaylanmaz, manuel inceleme icin isaretlenir.
    const paid = Number(result.paidPrice);
    const expected = Number(order.grandTotal);

    if (Math.abs(paid - expected) > 0.01) {
      await logSecurityEvent({
        type: "PAYMENT_EVENT",
        userId: order.userId,
        ipAddress: ip,
        userAgent,
        detail: `TUTAR UYUSMAZLIGI — siparis ${order.orderNumber}: beklenen ${expected}, cekilen ${paid}`,
      });

      await prisma.order.update({
        where: { id: order.id },
        data: {
          notes: `[SISTEM] Tutar uyusmazligi: beklenen ${expected}, cekilen ${paid}. Manuel inceleme gerekli.`,
        },
      });

      return fail(order.orderNumber);
    }

    // --- 5. SIPARISI ONAYLA ---
    let stockShortage: string | null = null;

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: "PAID",
          paymentStatus: "CAPTURED",
          events: {
            create: { fromStatus: "PENDING_PAYMENT", toStatus: "PAID", note: "Odeme onaylandi" },
          },
        },
      });

      await tx.payment.updateMany({
        where: { orderId: order.id },
        data: {
          status: "CAPTURED",
          providerPaymentId: result.paymentId,
          // MADDE 4.1 — Yalnizca son 4 hane ve kart markasi.
          // Tam kart numarasi hicbir zaman elimize gecmez.
          cardAssociation: result.cardAssociation,
          lastFourDigits: result.lastFourDigits,
          installment: result.installment,
          // Sunucu-sunucu dogrulamasi yapildi.
          webhookVerifiedAt: new Date(),
        },
      });

      // Rezervasyon kalici hale gelir. Rezervasyon suresi bu arada
      // dolup stok envantere donduyse commitReservation stogu
      // YENIDEN duser; yetmiyorsa siparis isaretlenir (para cekildi
      // ama urun yok — manuel mudahale).
      const commit = await commitReservation(tx, order.id);
      if (!commit.ok) {
        stockShortage = commit.shortages
          .map((s) => `${s.productName} (gereken ${s.needed}, kalan ${s.available})`)
          .join("; ");

        await tx.order.update({
          where: { id: order.id },
          data: {
            notes:
              `[SISTEM ${new Date().toISOString().slice(0, 10)}] Odeme alindi ancak stok yetersiz: ${stockShortage}. ` +
              `Manuel mudahale gerekli (stok girisi veya kismi iade).\n${order.notes ?? ""}`.slice(0, 2000),
          },
        });
      }
    });

    await logSecurityEvent({
      type: "PAYMENT_EVENT",
      userId: order.userId,
      ipAddress: ip,
      userAgent,
      detail: stockShortage
        ? `Odeme onaylandi ANCAK STOK YETERSIZ — siparis ${order.orderNumber}: ${stockShortage}`
        : `Odeme onaylandi — siparis ${order.orderNumber}`,
    });

    // TODO: siparis onay e-postasi (event-driven, Madde 6.4)

    return NextResponse.redirect(
      `${appUrl}/siparis/${order.orderNumber}?durum=basarili`,
      { status: 303 },
    );
  } catch (error) {
    console.error("[payment-callback] Hata:", error);
    return fail();
  }
}

/**
 * Basarisiz odemede siparisi iptal eder ve kaynaklari iade eder.
 *
 * Stok ve kupon hakki GERI VERILIR: musteri odeme yapamadi
 * diye urun bloke kalmamali.
 */
async function handleFailure(
  order: { id: string; couponId: string | null },
  reason: string,
): Promise<void> {
  try {
    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: order.id },
        data: {
          status: "CANCELLED",
          paymentStatus: "FAILED",
          cancelledAt: new Date(),
          cancelReason: reason.slice(0, 200),
          events: {
            create: {
              fromStatus: "PENDING_PAYMENT",
              toStatus: "CANCELLED",
              note: reason.slice(0, 200),
            },
          },
        },
      });

      await tx.payment.updateMany({
        where: { orderId: order.id },
        data: { status: "FAILED", failureReason: reason.slice(0, 200) },
      });

      await releaseReservation(tx, order.id);

      if (order.couponId) {
        await releaseCoupon(tx, order.couponId, order.id);
      }
    });
  } catch (error) {
    // Iade basarisiz olsa bile kullaniciya hata sayfasi
    // gosterilmeli. Suresi dolan rezervasyon isi stogu
    // yine de geri verecektir.
    console.error("[payment-callback] Iptal islemi basarisiz:", error);
  }
}

/**
 * GET ile gelen istekleri reddet.
 *
 * Callback yalnizca POST'tur. GET ile durum degistirmeye
 * calisan bir istek sapkindir ve islenmemelidir.
 */
export async function GET(): Promise<Response> {
  return new NextResponse("Method Not Allowed", { status: 405 });
}