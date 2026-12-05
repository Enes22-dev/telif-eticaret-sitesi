"use server";

import { prisma } from "@telif-eticaret/db";
import { z } from "zod";
import {
  localizeOrderItemNames,
  ORDER_ITEM_TRANSLATION_SELECT,
  requireSession,
  requestCancellation,
  requestRefund,
  getClientIp,
  getUserAgent,
  checkRateLimit,
  logSecurityEvent,
} from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";
import type { Dictionary } from "@/i18n/dictionaries/tr";

/**
 * Core iptal/iade sonucunu musterinin dilinde yazar. Core
 * yalnizca Turkce mesaj donduruyor (panel de ayni fonksiyonu
 * kullaniyor); bilinen durumlar eslenir, digerleri genel
 * hataya duser. Turkcede core mesaji aynen gosterilir.
 */
function requestErrorMessage(
  t: Dictionary,
  locale: string,
  message: string,
): string {
  if (locale === "tr") return message;
  const known: Record<string, string> = {
    "Siparis bulunamadi.": t.orderMsg.notFound,
    "Siparisiniz kargoya verildi. Iptal yerine iade talebi olusturabilirsiniz.":
      t.orderMsg.alreadyShipped,
    "Bu siparis icin iptal talebi olusturulamaz.": t.orderMsg.cancelNotAllowed,
    "Bu siparis icin iade talebi olusturulamaz.": t.orderMsg.refundNotAllowed,
  };
  return known[message] ?? t.errors.generic;
}

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  listMyOrders(page?)                → siparislerim
//  getMyOrder(orderNumber)            → siparis detayi
//  trackOrderAction(_, fd)            → uyeliksiz takip
//                                        name="orderNumber" name="email"
//  cancelOrderAction(_, fd)           → name="orderId" name="reason"
//  refundOrderAction(_, fd)           → name="orderId" name="reason"
// ============================================================

export type OrderActionState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

const PAGE_SIZE = 10;
const MAX_PAGE = 100;

// ============================================================
//  SIPARISLERIM
// ============================================================

export async function listMyOrders(page = 1) {
  const { t, locale } = await getI18n();
  const session = await requireSession();

  const safePage = Math.min(Math.max(1, Math.floor(page)), MAX_PAGE);

  // MADDE 1.3 (IDOR) — userId filtresi zorunlu.
  const where = { userId: session.user.id, deletedAt: null };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        grandTotal: true,
        createdAt: true,
        trackingNumber: true,
        shippingCarrier: true,
        items: {
          select: {
            productName: true,
            variantName: true,
            quantity: true,
            ...ORDER_ITEM_TRANSLATION_SELECT,
          },
          take: 3,
        },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (safePage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.order.count({ where }),
  ]);

  return {
    orders: orders.map((o) => ({
      ...o,
      items: o.items.map((i) => localizeOrderItemNames(i, locale)),
      grandTotal: o.grandTotal.toFixed(2),
      statusLabel: t.orderStatus[o.status],
    })),
    total,
    page: safePage,
    pageCount: Math.ceil(total / PAGE_SIZE),
  };
}

/**
 * Siparis detayi.
 *
 * orderNumber ile aranir ama userId ZORUNLU filtre.
 * Siparis numarasi tahmin edilemez olsa bile, sahiplik
 * kontrolu tek basina yeterli guvencedir (MADDE 1.3).
 */
export async function getMyOrder(orderNumber: string) {
  const { t, locale } = await getI18n();
  const session = await requireSession();

  if (!orderNumber || orderNumber.length > 40) return null;

  const order = await prisma.order.findFirst({
    where: {
      orderNumber,
      userId: session.user.id,
      deletedAt: null,
    },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      paymentMethod: true,
      paymentStatus: true,
      subtotal: true,
      discountTotal: true,
      shippingFee: true,
      grandTotal: true,
      couponCode: true,
      shipFullName: true,
      shipPhone: true,
      shipCountry: true,
      shipCity: true,
      shipDistrict: true,
      shipNeighborhood: true,
      shipFullAddress: true,
      invoiceType: true,
      invoiceNumber: true,
      invoiceUrl: true,
      shipmentStatus: true,
      shippingCarrier: true,
      trackingNumber: true,
      shippedAt: true,
      deliveredAt: true,
      cancelRequestedAt: true,
      cancelReason: true,
      createdAt: true,
      items: {
        select: {
          id: true,
          productName: true,
          variantName: true,
          unitPrice: true,
          quantity: true,
          lineTotal: true,
          ...ORDER_ITEM_TRANSLATION_SELECT,
        },
      },
      payments: {
        select: {
          status: true,
          cardAssociation: true,
          lastFourDigits: true,
          installment: true,
          // MADDE 25 — providerPaymentId, idempotencyKey ve
          // failureReason musteriye GITMEZ. Ic bilgilerdir;
          // hata sebebi kart deneme saldirilarina geri
          // bildirim saglar.
        },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
      events: {
        select: { toStatus: true, createdAt: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!order) return null;

  return {
    ...order,
    subtotal: order.subtotal.toFixed(2),
    discountTotal: order.discountTotal.toFixed(2),
    shippingFee: order.shippingFee.toFixed(2),
    grandTotal: order.grandTotal.toFixed(2),
    statusLabel: t.orderStatus[order.status],
    items: order.items.map((i) => ({
      ...localizeOrderItemNames(i, locale),
      unitPrice: i.unitPrice.toFixed(2),
      lineTotal: i.lineTotal.toFixed(2),
    })),
    timeline: order.events.map((e) => ({
      label: t.orderStatus[e.toStatus],
      date: e.createdAt,
    })),
    // Arayuz hangi butonlari gosterecegini bilsin.
    canCancel: ["PAID", "PREPARING"].includes(order.status),
    canRequestRefund: ["SHIPPED", "DELIVERED"].includes(order.status),
  };
}

// ============================================================
//  UYELIKSIZ SIPARIS TAKIBI — MADDE 16.1
// ============================================================

const trackSchema = z.object({
  orderNumber: z.string().trim().toUpperCase().min(5).max(40),
  email: z.string().trim().toLowerCase().email().max(254),
});

/**
 * Uyeliksiz siparis takibi.
 *
 * Kimlik dogrulamasi GEREKTIRMEZ; bu yuzden ozellikle
 * korunmasi gerekir:
 *   - IP bazli hiz siniri (enumeration'a karsi)
 *   - Siparis no + e-posta CIFTI eslesmelidir
 *   - Basarisiz denemeler guvenlik loguna yazilir
 *   - Donen veri MINIMUM: adres, tutar dokumu ve odeme
 *     bilgisi PAYLASILMAZ
 *
 * Siparis numarasi zaten tahmin edilemez (10 karakter
 * rastgele); e-posta esleşmesi ikinci katmandir.
 */
export async function trackOrderAction(
  _prev: OrderActionState & { order?: unknown },
  formData: FormData,
): Promise<OrderActionState & { order?: unknown }> {
  const { t } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const rl = await checkRateLimit("orderTrack", ip);

  if (!rl.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      ipAddress: ip,
      userAgent,
      detail: "order-track",
    });
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const parsed = trackSchema.safeParse({
    orderNumber: formData.get("orderNumber"),
    email: formData.get("email"),
  });

  // Bulunamadi / eslesmedi / format hatasi — HEPSI ayni mesaj.
  const notFound: OrderActionState = {
    status: "error",
    message: t.orderMsg.trackNotFound,
  };

  if (!parsed.success) return notFound;

  const { orderNumber, email } = parsed.data;

  try {
    const order = await prisma.order.findFirst({
      where: {
        orderNumber,
        deletedAt: null,
        // E-POSTA ESLESMESI ZORUNLU.
        user: { email },
      },
      select: {
        orderNumber: true,
        status: true,
        createdAt: true,
        shippingCarrier: true,
        trackingNumber: true,
        shippedAt: true,
        deliveredAt: true,
        // ADRES, TUTAR ve ODEME BILGISI YOK.
        // Uyeliksiz uc yalnizca "siparisim nerede" sorusuna
        // cevap verir. Fazlasi, siparis numarasini ele
        // geciren birine gereksiz bilgi saglar.
      },
    });

    if (!order) {
      await logSecurityEvent({
        type: "ORDER_TRACK_ATTEMPT",
        email,
        ipAddress: ip,
        userAgent,
        detail: `Basarisiz takip denemesi — ${orderNumber}`,
      });
      return notFound;
    }

    return {
      status: "success",
      message: t.orderMsg.found,
      order: {
        orderNumber: order.orderNumber,
        statusLabel: t.orderStatus[order.status],
        createdAt: order.createdAt,
        shippingCarrier: order.shippingCarrier,
        trackingNumber: order.trackingNumber,
        shippedAt: order.shippedAt,
        deliveredAt: order.deliveredAt,
      },
    };
  } catch (error) {
    console.error("[track-order] Hata:", error);
    return notFound;
  }
}

// ============================================================
//  IPTAL / IADE TALEBI
// ============================================================

const requestSchema = z.object({
  orderId: z.string().min(1).max(40),
  reason: z.string().trim().min(5, "Lutfen bir sebep yazin.").max(500),
});

export async function cancelOrderAction(
  _prev: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const { locale, t } = await getI18n();
  const session = await requireSession();

  const parsed = requestSchema.safeParse({
    orderId: formData.get("orderId"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: t.orderMsg.reasonRequired,
    };
  }

  const result = await requestCancellation(
    session.user.id,
    parsed.data.orderId,
    parsed.data.reason,
  );

  if (!result.ok) {
    return { status: "error", message: requestErrorMessage(t, locale, result.message) };
  }

  return {
    status: "success",
    message: t.orderMsg.cancelRequested,
  };
}

export async function refundOrderAction(
  _prev: OrderActionState,
  formData: FormData,
): Promise<OrderActionState> {
  const { locale, t } = await getI18n();
  const session = await requireSession();

  const parsed = requestSchema.safeParse({
    orderId: formData.get("orderId"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: t.orderMsg.reasonRequired,
    };
  }

  const result = await requestRefund(
    session.user.id,
    parsed.data.orderId,
    parsed.data.reason,
  );

  if (!result.ok) {
    return { status: "error", message: requestErrorMessage(t, locale, result.message) };
  }

  return {
    status: "success",
    message: t.orderMsg.refundRequested,
  };
}