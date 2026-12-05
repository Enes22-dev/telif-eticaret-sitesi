import { prisma, Prisma } from "@telif-eticaret/db";
import type { OrderStatus } from "@telif-eticaret/db";
import { releaseReservation } from "./reservation";
import { releaseCoupon } from "../coupon/validate";

// ============================================================
//  SIPARIS DURUM MAKINESI — MADDE 6.4
//
//  Neden bir durum makinesi gerekli:
//  Durum alanini serbest birakirsak, bir hata (veya kotu
//  niyetli bir istek) odenmemis siparisi "kargoya verildi"
//  yapabilir. Gecerli gecisleri acikca tanimlayarak bunu
//  imkansiz kiliyoruz.
//
//  Kural: bir gecis bu haritada YOKSA yapilamaz.
// ============================================================

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  // Odeme bekleniyor → onaylanabilir veya iptal edilebilir.
  PENDING_PAYMENT: ["PAID", "CANCELLED"],

  // Odendi → hazirliga gecer, iptal/iade talebi alabilir.
  PAID: ["PREPARING", "CANCEL_REQUESTED", "CANCELLED", "REFUND_REQUESTED"],

  // Hazirlaniyor → kargolanir veya iptal edilir.
  PREPARING: ["SHIPPED", "CANCEL_REQUESTED", "CANCELLED"],

  // Kargoya verildi → ARTIK IPTAL EDILEMEZ, yalnizca iade.
  SHIPPED: ["DELIVERED", "REFUND_REQUESTED"],

  // Teslim edildi → yalnizca iade.
  DELIVERED: ["REFUND_REQUESTED"],

  // Iptal talebi → onaylanir veya reddedilip surece doner.
  CANCEL_REQUESTED: ["CANCELLED", "PAID", "PREPARING"],

  // Iade talebi → onaylanir veya reddedilip surece doner.
  REFUND_REQUESTED: ["REFUNDED", "PAID", "PREPARING", "SHIPPED", "DELIVERED"],

  // Nihai durumlar — buradan cikis YOK.
  CANCELLED: [],
  REFUNDED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from]?.includes(to) ?? false;
}

/** Musteriye gosterilecek durum metinleri. */
export const STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Odeme bekleniyor",
  PAID: "Odeme alindi",
  PREPARING: "Hazirlaniyor",
  SHIPPED: "Kargoya verildi",
  DELIVERED: "Teslim edildi",
  CANCEL_REQUESTED: "Iptal talebi alindi",
  CANCELLED: "Iptal edildi",
  REFUND_REQUESTED: "Iade talebi alindi",
  REFUNDED: "Iade edildi",
};

/**
 * Hangi durum degisikliginde musteriye e-posta gider.
 *
 * MADDE 6.4 — Otomasyon. Manuel gonderim YOK; durum
 * degisince olay tetiklenir.
 *
 * CANCEL_REQUESTED ve REFUND_REQUESTED listede YOK:
 * talebi zaten musteri olusturdu, kendisine bildirmeye
 * gerek yok. Onay/red sonucunda mail gider.
 */
const EMAIL_ON_STATUS: OrderStatus[] = [
  "PAID",
  "PREPARING",
  "SHIPPED",
  "DELIVERED",
  "CANCELLED",
  "REFUNDED",
];

export function shouldEmailOnStatus(status: OrderStatus): boolean {
  return EMAIL_ON_STATUS.includes(status);
}

// ============================================================
//  DURUM DEGISTIRME
// ============================================================

export type TransitionInput = {
  orderId: string;
  to: OrderStatus;
  /** Islemi yapan admin. Musteri talepleri icin null. */
  actorId?: string | null;
  note?: string | null;
  /** Kargo bilgileri — SHIPPED gecisinde zorunlu. */
  shipping?: {
    carrier: string;
    trackingNumber: string;
  };
};

export type TransitionResult =
  | { ok: true; from: OrderStatus; to: OrderStatus; eventId: string }
  | { ok: false; message: string };

/**
 * Siparis durumunu degistirir.
 *
 * Tum yan etkiler (stok iadesi, kupon iadesi, olay kaydi)
 * TEK TRANSACTION icinde yapilir.
 */
export async function transitionOrder(
  input: TransitionInput,
): Promise<TransitionResult> {
  try {
    return await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: input.orderId },
        select: {
          id: true,
          status: true,
          couponId: true,
          orderNumber: true,
        },
      });

      if (!order) {
        return { ok: false as const, message: "Siparis bulunamadi." };
      }

      const from = order.status;

      // GECIS KONTROLU.
      // Ayni duruma gecis de reddedilir: gereksiz olay kaydi
      // ve tekrar e-posta olusmasin.
      if (from === input.to) {
        return { ok: false as const, message: "Siparis zaten bu durumda." };
      }

      if (!canTransition(from, input.to)) {
        return {
          ok: false as const,
          message: `"${STATUS_LABELS[from]}" durumundan "${STATUS_LABELS[input.to]}" durumuna gecilemez.`,
        };
      }

      // KARGO bilgisi SHIPPED icin zorunlu: takip numarasi
      // olmadan musteriye "kargoya verildi" demek anlamsiz.
      if (input.to === "SHIPPED") {
        if (!input.shipping?.carrier || !input.shipping.trackingNumber) {
          return {
            ok: false as const,
            message: "Kargo firmasi ve takip numarasi zorunlu.",
          };
        }
      }

      // GECISI ATOMIK OLARAK SAHIPLEN.
      //
      // findUnique kilit almaz. Iki eszamanli gecis (ornegin bir
      // sekme "Iptal", digeri "Hazirla") ikisi de status=from
      // okuyup ikisi de yan etki (stok/kupon iadesi) uygulayabilir
      // ve son update statuyu ezer → statu ile yan etki tutarsiz
      // kalir. Bu kosullu updateMany satiri KILITLER; count === 0
      // ise baskasi durumu bu arada degistirmis.
      const claimed = await tx.order.updateMany({
        where: { id: order.id, status: from },
        data: { status: input.to },
      });

      if (claimed.count === 0) {
        return {
          ok: false as const,
          message:
            "Siparisin durumu bu sirada degisti. Sayfayi yenileyip tekrar deneyin.",
        };
      }

      const data: Prisma.OrderUpdateManyMutationInput = {};

      // --- Duruma ozel alanlar ---
      if (input.to === "SHIPPED") {
        data.shipmentStatus = "SHIPPED";
        data.shippingCarrier = input.shipping!.carrier.slice(0, 50);
        data.trackingNumber = input.shipping!.trackingNumber.slice(0, 100);
        data.shippedAt = new Date();
      }

      if (input.to === "DELIVERED") {
        data.shipmentStatus = "DELIVERED";
        data.deliveredAt = new Date();
      }

      if (input.to === "CANCEL_REQUESTED") {
        data.cancelRequestedAt = new Date();
        data.cancelReason = input.note?.slice(0, 500) ?? null;
      }

      if (input.to === "CANCELLED") {
        data.cancelledAt = new Date();
        if (input.note) data.cancelReason = input.note.slice(0, 500);

        // MADDE 4.2 — Iptal edilen siparisin stogu GERI VERILIR.
        // Odeme alinmadiysa rezervasyon serbest kalir; alindiysa
        // urunler tekrar satisa acilir.
        await releaseReservation(tx, order.id);

        // Kupon hakki da iade edilir: musteri iptal ettigi
        // siparis yuzunden kuponunu kaybetmemeli.
        if (order.couponId) {
          await releaseCoupon(tx, order.couponId, order.id);
        }
      }

      if (input.to === "REFUNDED") {
        data.paymentStatus = "REFUNDED";

        // Iade edilen urunler tekrar satisa acilir.
        await releaseReservation(tx, order.id);

        if (order.couponId) {
          await releaseCoupon(tx, order.couponId, order.id);
        }
      }

      // status adim 1'de degisti; burada yalnizca duruma ozel
      // ek alanlar varsa yazilir. Satir zaten kilitli.
      if (Object.keys(data).length > 0) {
        await tx.order.update({ where: { id: order.id }, data });
      }

      // OLAY KAYDI.
      // Bu kayit hem gecmis izini tutar hem de e-posta
      // gonderiminin idempotency anahtaridir: emailSentAt
      // dolu olan olay icin tekrar mail gitmez.
      const event = await tx.orderEvent.create({
        data: {
          orderId: order.id,
          fromStatus: from,
          toStatus: input.to,
          note: input.note?.slice(0, 500) ?? null,
        },
        select: { id: true },
      });

      return {
        ok: true as const,
        from,
        to: input.to,
        eventId: event.id,
      };
    });
  } catch (error) {
    console.error("[transition-order] Hata:", error);
    return { ok: false, message: "Islem tamamlanamadi." };
  }
}

// ============================================================
//  MUSTERI IPTAL TALEBI — MADDE 6.2
// ============================================================

/**
 * Musteri kendi siparisi icin iptal talebi olusturur.
 *
 * MADDE 1.3 (IDOR): siparis BU KULLANICIYA ait olmali.
 * userId filtresi olmadan baskasinin siparisi iptal edilebilirdi.
 *
 * Kargoya verilmis siparis iptal EDILEMEZ — durum makinesi
 * bunu zaten engelliyor; burada anlamli bir mesaj veriyoruz.
 */
export async function requestCancellation(
  userId: string,
  orderId: string,
  reason: string,
): Promise<TransitionResult> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId, deletedAt: null },
    select: { id: true, status: true },
  });

  if (!order) {
    // "Size ait degil" DEMIYORUZ — siparisin varligi sizmasin.
    return { ok: false, message: "Siparis bulunamadi." };
  }

  if (order.status === "SHIPPED" || order.status === "DELIVERED") {
    return {
      ok: false,
      message:
        "Siparisiniz kargoya verildi. Iptal yerine iade talebi olusturabilirsiniz.",
    };
  }

  if (!canTransition(order.status, "CANCEL_REQUESTED")) {
    return {
      ok: false,
      message: "Bu siparis icin iptal talebi olusturulamaz.",
    };
  }

  return transitionOrder({
    orderId: order.id,
    to: "CANCEL_REQUESTED",
    actorId: null,
    note: `Musteri talebi: ${reason.slice(0, 400)}`,
  });
}

export async function requestRefund(
  userId: string,
  orderId: string,
  reason: string,
): Promise<TransitionResult> {
  const order = await prisma.order.findFirst({
    where: { id: orderId, userId, deletedAt: null },
    select: { id: true, status: true, deliveredAt: true },
  });

  if (!order) return { ok: false, message: "Siparis bulunamadi." };

  if (!canTransition(order.status, "REFUND_REQUESTED")) {
    return { ok: false, message: "Bu siparis icin iade talebi olusturulamaz." };
  }

  // MADDE 7 — Cayma hakki suresi.
  // Yasal asgari 14 gun; sure disinda talep engellenmez ama
  // yonetici bilgilendirilir (isletme daha uzun sure taniyabilir).
  const withinPeriod =
    !order.deliveredAt ||
    Date.now() - order.deliveredAt.getTime() <= 14 * 24 * 60 * 60 * 1000;

  return transitionOrder({
    orderId: order.id,
    to: "REFUND_REQUESTED",
    actorId: null,
    note: `Musteri talebi${withinPeriod ? "" : " (cayma suresi disinda)"}: ${reason.slice(0, 380)}`,
  });
}