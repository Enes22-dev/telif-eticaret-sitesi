import { NextResponse } from "next/server";
import { prisma } from "@telif-eticaret/db";
import {
  verifyWebhookSignature,
  complete3DS,
  commitReservation,
  releaseReservation,
  releaseCoupon,
  sendOrderStatusEmail,
  logSecurityEvent,
  getClientIp,
} from "@telif-eticaret/core";

// ============================================================
//  IYZICO WEBHOOK — MADDE 4.2
//
//  Bu uc, callback'in YEDEK KANALIDIR.
//
//  Neden gerekli: 3DS callback'i kullanicinin TARAYICISI
//  uzerinden gelir. Kullanici odeme sonrasi sayfayi kapatir,
//  internet koparsa veya tarayici cokerse callback HIC
//  ULASMAZ. O durumda para cekilmis ama siparis onaylanmamis
//  olur — musteri odeme yapar, urun gelmez.
//
//  Webhook sunucu-sunucu gelir ve bu boslugu kapatir.
//
//  KRITIK: Bu uc internete aciktir. Adresi bilen herkes
//  istek gonderebilir. Imza dogrulanmadan HICBIR bildirim
//  islenmez.
// ============================================================

type WebhookPayload = {
  iyziEventType?: string;
  iyziEventTime?: number;
  iyziReferenceCode?: string;
  paymentId?: number | string;
  iyziPaymentId?: number | string;
  token?: string;
  paymentConversationId?: string;
  status?: string;
};

export async function POST(request: Request): Promise<Response> {
  const ip = await getClientIp();

  try {
    const raw = await request.text();

    // Asiri buyuk govde ile bellek tuketilmesin.
    if (raw.length > 10_000) {
      return new NextResponse("Payload too large", { status: 413 });
    }

    let payload: WebhookPayload;
    try {
      payload = JSON.parse(raw) as WebhookPayload;
    } catch {
      return new NextResponse("Bad Request", { status: 400 });
    }

    const signature = request.headers.get("x-iyz-signature-v3");

    // --- IMZA DOGRULAMA ---
    if (
      !payload.iyziEventType ||
      !payload.paymentConversationId ||
      !payload.status ||
      !verifyWebhookSignature(signature, {
        iyziEventType: payload.iyziEventType,
        paymentId: payload.paymentId ? String(payload.paymentId) : undefined,
        iyziPaymentId: payload.iyziPaymentId
          ? String(payload.iyziPaymentId)
          : undefined,
        token: payload.token,
        paymentConversationId: payload.paymentConversationId,
        status: payload.status,
      })
    ) {
      await logSecurityEvent({
        type: "PAYMENT_EVENT",
        ipAddress: ip,
        detail: `WEBHOOK IMZASI DOGRULANAMADI — event: ${payload.iyziEventType ?? "?"}`,
      });

      // 401 yerine 200 donuyoruz: iyzico basarisiz yanitlarda
      // tekrar dener. Gecersiz imzali istek zaten islenmedi,
      // tekrar denemesinin anlami yok.
      return NextResponse.json({ received: true });
    }

    // conversationId = bizim orderNumber
    const order = await prisma.order.findUnique({
      where: { orderNumber: payload.paymentConversationId },
      select: {
        id: true,
        orderNumber: true,
        userId: true,
        status: true,
        grandTotal: true,
        couponId: true,
        notes: true,
      },
    });

    if (!order) {
      await logSecurityEvent({
        type: "PAYMENT_EVENT",
        ipAddress: ip,
        detail: `Webhook: siparis bulunamadi — ${payload.paymentConversationId}`,
      });
      return NextResponse.json({ received: true });
    }

    // --- TEKRAR ISLEME KORUMASI ---
    // Callback zaten islediyse burada bir sey yapilmaz.
    // Webhook ve callback ayni odeme icin ikisi birden
    // gelebilir; yalnizca ilki islenmelidir.
    if (order.status !== "PENDING_PAYMENT") {
      return NextResponse.json({ received: true });
    }

    const eventType = payload.iyziEventType.toUpperCase();

    // --- BASARILI ODEME ---
    if (
      payload.status === "SUCCESS" &&
      (eventType.includes("PAYMENT") || eventType.includes("THREE_DS"))
    ) {
      const paymentId = String(payload.paymentId ?? payload.iyziPaymentId ?? "");

      if (!paymentId) return NextResponse.json({ received: true });

      // Webhook'un "basarili" demesi YETMEZ. iyzico'ya
      // sunucu-sunucu sorup kesin sonucu aliyoruz.
      const result = await complete3DS(paymentId, order.orderNumber);

      if (!result.ok) {
        await logSecurityEvent({
          type: "PAYMENT_EVENT",
          userId: order.userId,
          ipAddress: ip,
          detail: `Webhook: odeme dogrulanamadi — ${order.orderNumber}`,
        });
        return NextResponse.json({ received: true });
      }

      // Tutar kontrolu — callback'teki ile ayni mantik.
      const paid = Number(result.paidPrice);
      const expected = Number(order.grandTotal);

      if (Math.abs(paid - expected) > 0.01) {
        await logSecurityEvent({
          type: "PAYMENT_EVENT",
          userId: order.userId,
          ipAddress: ip,
          detail: `Webhook TUTAR UYUSMAZLIGI — ${order.orderNumber}: beklenen ${expected}, cekilen ${paid}`,
        });

        await prisma.order.update({
          where: { id: order.id },
          data: {
            notes: `[SISTEM] Webhook tutar uyusmazligi: beklenen ${expected}, cekilen ${paid}.`,
          },
        });

        return NextResponse.json({ received: true });
      }

      // KOSULLU GUNCELLEME.
      // Callback bu arada islediyse count 0 doner ve
      // siparis ikinci kez islenmez.
      const updated = await prisma.order.updateMany({
        where: { id: order.id, status: "PENDING_PAYMENT" },
        data: { status: "PAID", paymentStatus: "CAPTURED" },
      });

      if (updated.count === 0) {
        return NextResponse.json({ received: true });
      }

      let stockShortage: string | null = null;

      await prisma.$transaction(async (tx) => {
        await tx.payment.updateMany({
          where: { orderId: order.id },
          data: {
            status: "CAPTURED",
            providerPaymentId: result.paymentId,
            cardAssociation: result.cardAssociation,
            lastFourDigits: result.lastFourDigits,
            installment: result.installment,
            webhookVerifiedAt: new Date(),
          },
        });

        // Rezervasyon suresi dolduysa stok yeniden dusurulur;
        // yetmiyorsa siparis isaretlenir.
        const commit = await commitReservation(tx, order.id);
        if (!commit.ok) {
          stockShortage = commit.shortages
            .map((s) => `${s.productName} (gereken ${s.needed}, kalan ${s.available})`)
            .join("; ");

          await tx.order.update({
            where: { id: order.id },
            data: {
              notes:
                `[SISTEM ${new Date().toISOString().slice(0, 10)}] Odeme alindi (webhook) ancak stok yetersiz: ${stockShortage}. ` +
                `Manuel mudahale gerekli.\n${order.notes ?? ""}`.slice(0, 2000),
            },
          });
        }
      });

      const event = await prisma.orderEvent.create({
        data: {
          orderId: order.id,
          fromStatus: "PENDING_PAYMENT",
          toStatus: "PAID",
          note: "Odeme webhook ile onaylandi",
        },
        select: { id: true },
      });

      await sendOrderStatusEmail(event.id).catch(() => {});

      await logSecurityEvent({
        type: "PAYMENT_EVENT",
        userId: order.userId,
        ipAddress: ip,
        detail: stockShortage
          ? `Webhook ile odeme onaylandi ANCAK STOK YETERSIZ — ${order.orderNumber}: ${stockShortage}`
          : `Webhook ile odeme onaylandi — ${order.orderNumber}`,
      });

      return NextResponse.json({ received: true });
    }

    // --- BASARISIZ ODEME ---
    if (payload.status === "FAILURE") {
      await prisma.$transaction(async (tx) => {
        const cancelled = await tx.order.updateMany({
          where: { id: order.id, status: "PENDING_PAYMENT" },
          data: {
            status: "CANCELLED",
            paymentStatus: "FAILED",
            cancelledAt: new Date(),
            cancelReason: "Odeme basarisiz (webhook)",
          },
        });

        if (cancelled.count === 0) return;

        await tx.payment.updateMany({
          where: { orderId: order.id },
          data: { status: "FAILED" },
        });

        // Stok ve kupon hakki geri verilir.
        await releaseReservation(tx, order.id);
        if (order.couponId) {
          await releaseCoupon(tx, order.couponId, order.id);
        }
      });

      return NextResponse.json({ received: true });
    }

    // Diger olay turleri: islem yapilmaz.
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[iyzico-webhook] Hata:", error);
    // 500 donmuyoruz: iyzico tekrar dener ve ayni hata
    // dongusune girer. Hata loglandi.
    return NextResponse.json({ received: true });
  }
}

/** GET kabul edilmez — webhook yalnizca POST'tur. */
export async function GET(): Promise<Response> {
  return new NextResponse("Method Not Allowed", { status: 405 });
}