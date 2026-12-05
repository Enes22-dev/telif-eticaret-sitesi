"use server";

import { prisma, Prisma } from "@telif-eticaret/db";
import type { OrderStatus } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  requireAdmin,
  requireStepUp,
  consumeStepUp,
  authGuardMessage,
  transitionOrder,
  commitReservation,
  sendOrderStatusEmail,
  canTransition,
  STATUS_LABELS,
  refund as iyzicoRefund,
  getClientIp,
  getUserAgent,
  logAuditEvent,
  logSecurityEvent,
} from "@telif-eticaret/core";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  listOrders({ query?, status?, page? })
//  getOrderDetail(orderId)
//  changeOrderStatusAction(_, fd)  name="orderId" "status" "note"
//  markShippedAction(_, fd)        name="orderId" "carrier" "trackingNumber"
//  confirmBankTransferAction(_, fd) name="orderId" "note"
//  approveRefundAction(_, fd)      name="orderId" "amount" "reason"
//                                  (SUPER_ADMIN + step-up)
//  rejectRequestAction(_, fd)      name="orderId" "note"
// ============================================================

export type OrderAdminState =
  | { status: "idle" }
  | { status: "error"; message: string; needsStepUp?: boolean }
  | { status: "success"; message: string };

const GENERIC_ERROR = "Islem tamamlanamadi.";

// MADDE 16.2 — Kaynak tuketimi siniri.
const PAGE_SIZE = 25;
const MAX_PAGE = 400;

// ============================================================
//  LISTELEME
// ============================================================

const listSchema = z.object({
  query: z.string().trim().max(100).optional(),
  status: z
    .enum([
      "PENDING_PAYMENT",
      "PAID",
      "PREPARING",
      "SHIPPED",
      "DELIVERED",
      "CANCEL_REQUESTED",
      "CANCELLED",
      "REFUND_REQUESTED",
      "REFUNDED",
    ])
    .optional(),
  page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
});

export async function listOrders(
  input: { query?: string; status?: string; page?: number } = {},
) {
  await requireAdmin();

  const parsed = listSchema.safeParse(input);
  const f = parsed.success ? parsed.data : { page: 1 };

  const where: Prisma.OrderWhereInput = {
    deletedAt: null,
    ...(f.status ? { status: f.status as OrderStatus } : {}),
    ...(f.query
      ? {
          OR: [
            { orderNumber: { contains: f.query, mode: "insensitive" } },
            { shipFullName: { contains: f.query, mode: "insensitive" } },
            { shipPhone: { contains: f.query } },
            { user: { email: { contains: f.query, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [orders, total] = await Promise.all([
    prisma.order.findMany({
      where,
      select: {
        id: true,
        orderNumber: true,
        status: true,
        paymentMethod: true,
        paymentStatus: true,
        grandTotal: true,
        shipFullName: true,
        shipCity: true,
        trackingNumber: true,
        createdAt: true,
        user: { select: { id: true, email: true, fullName: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (f.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.order.count({ where }),
  ]);

  return {
    orders: orders.map((o) => ({
      ...o,
      grandTotal: o.grandTotal.toFixed(2),
      statusLabel: STATUS_LABELS[o.status],
    })),
    total,
    page: f.page,
    pageCount: Math.ceil(total / PAGE_SIZE),
  };
}

export async function getOrderDetail(orderId: string) {
  await requireAdmin();

  if (!orderId || orderId.length > 40) return null;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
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
      shipPostalCode: true,
      invoiceType: true,
      invoiceTitle: true,
      invoiceTaxNumber: true,
      invoiceTaxOffice: true,
      invoiceStatus: true,
      invoiceNumber: true,
      shipmentStatus: true,
      shippingCarrier: true,
      trackingNumber: true,
      shippedAt: true,
      deliveredAt: true,
      bankTransferDeclaredAt: true,
      bankTransferConfirmedAt: true,
      cancelRequestedAt: true,
      cancelReason: true,
      notes: true,
      createdAt: true,
      user: { select: { id: true, email: true, fullName: true, phone: true } },
      items: {
        select: {
          id: true,
          productName: true,
          variantName: true,
          sku: true,
          unitPrice: true,
          quantity: true,
          lineTotal: true,
        },
      },
      payments: {
        select: {
          id: true,
          status: true,
          amount: true,
          provider: true,
          providerPaymentId: true,
          cardAssociation: true,
          lastFourDigits: true,
          installment: true,
          webhookVerifiedAt: true,
          failureReason: true,
          createdAt: true,
          // MADDE 25 — idempotencyKey arayuze GITMEZ.
          // Ic bir isaretleyicidir; disariya cikmasi
          // tekrar oynatma denemelerine yardim eder.
        },
        orderBy: { createdAt: "desc" },
      },
      refunds: {
        select: {
          id: true,
          amount: true,
          reason: true,
          requestedAt: true,
          approvedAt: true,
          completedAt: true,
        },
      },
      events: {
        select: {
          id: true,
          fromStatus: true,
          toStatus: true,
          note: true,
          emailSentAt: true,
          createdAt: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!order) return null;

  // Hangi durumlara gecilebilir? Arayuz yalnizca gecerli
  // secenekleri gosterir.
  const allowedTransitions = (
    [
      "PAID",
      "PREPARING",
      "SHIPPED",
      "DELIVERED",
      "CANCELLED",
      "REFUNDED",
    ] as OrderStatus[]
  ).filter((s) => canTransition(order.status, s));

  return {
    ...order,
    subtotal: order.subtotal.toFixed(2),
    discountTotal: order.discountTotal.toFixed(2),
    shippingFee: order.shippingFee.toFixed(2),
    grandTotal: order.grandTotal.toFixed(2),
    statusLabel: STATUS_LABELS[order.status],
    allowedTransitions: allowedTransitions.map((s) => ({
      value: s,
      label: STATUS_LABELS[s],
    })),
    items: order.items.map((i) => ({
      ...i,
      unitPrice: i.unitPrice.toFixed(2),
      lineTotal: i.lineTotal.toFixed(2),
    })),
    payments: order.payments.map((p) => ({
      ...p,
      amount: p.amount.toFixed(2),
    })),
    refunds: order.refunds.map((r) => ({ ...r, amount: r.amount.toFixed(2) })),
  };
}

// ============================================================
//  DURUM DEGISTIRME
// ============================================================

const statusSchema = z.object({
  orderId: z.string().min(1).max(40),
  status: z.enum([
    "PAID",
    "PREPARING",
    "DELIVERED",
    "CANCELLED",
  ]),
  note: z.string().trim().max(500).optional().or(z.literal("")),
});

export async function changeOrderStatusAction(
  _prev: OrderAdminState,
  formData: FormData,
): Promise<OrderAdminState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = statusSchema.safeParse({
    orderId: formData.get("orderId"),
    status: formData.get("status"),
    note: formData.get("note") ?? "",
  });

  if (!parsed.success) {
    return { status: "error", message: "Gecersiz durum secimi." };
  }

  const { orderId, status, note } = parsed.data;

  try {
    const before = await prisma.order.findUnique({
      where: { id: orderId },
      select: { status: true, orderNumber: true },
    });

    if (!before) return { status: "error", message: "Siparis bulunamadi." };

    // Durum makinesi gecisi dogrular.
    const result = await transitionOrder({
      orderId,
      to: status,
      actorId: admin.user.id,
      note: note || null,
    });

    if (!result.ok) {
      return { status: "error", message: result.message };
    }

    await logAuditEvent({
      actorId: admin.user.id,
      action: "ORDER_STATUS_CHANGED",
      entityType: "Order",
      entityId: orderId,
      oldValue: { status: result.from, orderNumber: before.orderNumber },
      newValue: { status: result.to, note: note || null },
      ipAddress: ip,
      userAgent,
    });

    // MADDE 6.4 — Otomatik bildirim.
    // Hata yutulur: mail gitmese de durum degisikligi gecerlidir.
    // Bekleyen bildirimler zamanlanmis is tarafindan tekrar denenir.
    await sendOrderStatusEmail(result.eventId).catch(() => {});

    revalidatePath("/siparisler");
    return {
      status: "success",
      message: `Siparis durumu "${STATUS_LABELS[status]}" olarak guncellendi.`,
    };
  } catch (error) {
    console.error("[change-order-status] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  KARGOYA VERME
// ============================================================

const shipSchema = z.object({
  orderId: z.string().min(1).max(40),
  carrier: z.string().trim().min(2, "Kargo firmasi secin.").max(50),
  trackingNumber: z
    .string()
    .trim()
    .min(5, "Takip numarasi cok kisa.")
    .max(100)
    .regex(/^[A-Za-z0-9-]+$/, "Takip numarasi gecersiz karakter iceriyor."),
});

export async function markShippedAction(
  _prev: OrderAdminState,
  formData: FormData,
): Promise<OrderAdminState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = shipSchema.safeParse({
    orderId: formData.get("orderId"),
    carrier: formData.get("carrier"),
    trackingNumber: formData.get("trackingNumber"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Lutfen formu kontrol edin.",
    };
  }

  const { orderId, carrier, trackingNumber } = parsed.data;

  try {
    const result = await transitionOrder({
      orderId,
      to: "SHIPPED",
      actorId: admin.user.id,
      shipping: { carrier, trackingNumber },
    });

    if (!result.ok) return { status: "error", message: result.message };

    await logAuditEvent({
      actorId: admin.user.id,
      action: "ORDER_SHIPPED",
      entityType: "Order",
      entityId: orderId,
      oldValue: { status: result.from },
      newValue: { status: "SHIPPED", carrier, trackingNumber },
      ipAddress: ip,
      userAgent,
    });

    await sendOrderStatusEmail(result.eventId).catch(() => {});

    revalidatePath("/siparisler");
    return { status: "success", message: "Siparis kargoya verildi olarak isaretlendi." };
  } catch (error) {
    console.error("[mark-shipped] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  HAVALE MUTABAKATI — MADDE 4.2
// ============================================================

/**
 * Havale odemesini ELLE onaylar.
 *
 * KRITIK: Musterinin "havale yaptim" beyani siparisi
 * ONAYLAMAZ. Yonetici banka hesabini kontrol edip parayi
 * gordukten sonra bu islemi yapar.
 *
 * Otomatik onay verilseydi, "havale yaptim" diyen herkes
 * odeme yapmadan urun alabilirdi.
 */
export async function confirmBankTransferAction(
  _prev: OrderAdminState,
  formData: FormData,
): Promise<OrderAdminState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const orderId = String(formData.get("orderId") ?? "");
  const note = String(formData.get("note") ?? "").trim().slice(0, 300);

  if (!orderId || orderId.length > 40) {
    return { status: "error", message: GENERIC_ERROR };
  }

  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        status: true,
        paymentMethod: true,
        grandTotal: true,
        orderNumber: true,
        notes: true,
      },
    });

    if (!order) return { status: "error", message: "Siparis bulunamadi." };

    if (order.paymentMethod !== "BANK_TRANSFER") {
      return { status: "error", message: "Bu siparis havale ile odenmiyor." };
    }

    if (order.status !== "PENDING_PAYMENT") {
      return { status: "error", message: "Bu siparis zaten islenmis." };
    }

    const result = await transitionOrder({
      orderId,
      to: "PAID",
      actorId: admin.user.id,
      note: `Havale mutabakati: ${note || "onaylandi"}`,
    });

    if (!result.ok) return { status: "error", message: result.message };

    let stockShortage: string | null = null;

    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id: orderId },
        data: {
          bankTransferConfirmedAt: new Date(),
          bankTransferConfirmedBy: admin.user.id,
          paymentStatus: "CAPTURED",
        },
      });

      await tx.payment.updateMany({
        where: { orderId },
        data: { status: "CAPTURED", webhookVerifiedAt: new Date() },
      });

      // Rezervasyonu kalici hale getir. Havale rezervasyonu 3 gun
      // tutulur; bu sure icinde onaylandiysa rezervasyon hala
      // aktiftir. Gecmisse stok serbest birakilmis olabilir —
      // commitReservation yeniden duser, yetmiyorsa uyarir.
      const commit = await commitReservation(tx, orderId);
      if (!commit.ok) {
        stockShortage = commit.shortages
          .map((s) => `${s.productName} (gereken ${s.needed}, kalan ${s.available})`)
          .join("; ");

        await tx.order.update({
          where: { id: orderId },
          data: {
            notes:
              `[SISTEM ${new Date().toISOString().slice(0, 10)}] Havale onaylandi ancak stok yetersiz: ${stockShortage}. ` +
              `Stok girisi yapin veya musteriyle gorusun.\n${order.notes ?? ""}`.slice(0, 2000),
          },
        });
      }
    });

    // Havale onayi para hareketi demektir; guvenlik loguna
    // da yazilir (MADDE 5.2).
    await logSecurityEvent({
      type: "PAYMENT_EVENT",
      userId: admin.user.id,
      ipAddress: ip,
      userAgent,
      detail: `Havale onaylandi — siparis ${order.orderNumber}, tutar ${order.grandTotal.toFixed(2)}`,
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "BANK_TRANSFER_CONFIRMED",
      entityType: "Order",
      entityId: orderId,
      newValue: {
        orderNumber: order.orderNumber,
        amount: order.grandTotal.toFixed(2),
        note,
      },
      ipAddress: ip,
      userAgent,
    });

    await sendOrderStatusEmail(result.eventId).catch(() => {});

    revalidatePath("/siparisler");

    if (stockShortage) {
      return {
        status: "success",
        message: `Havale onaylandi. DIKKAT: stok yetersiz — ${stockShortage}. Stok girisi yapin veya musteriyle gorusun.`,
      };
    }

    return { status: "success", message: "Havale onaylandi, siparis islemde." };
  } catch (error) {
    console.error("[confirm-bank-transfer] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  IADE — MADDE 4.4
// ============================================================

const refundSchema = z.object({
  orderId: z.string().min(1).max(40),
  amount: z
    .string()
    .trim()
    .regex(/^\d{1,8}([.,]\d{1,2})?$/, "Gecerli bir tutar girin.")
    .transform((v) => v.replace(",", ".")),
  reason: z.string().trim().min(3, "Gerekce girin.").max(500),
});

/**
 * Iadeyi onaylar ve iyzico'dan parayi geri gonderir.
 *
 * MADDE 12 — Step-up auth ZORUNLU. Para cikisi iceren bir
 * islemdir; oturumu ele geciren biri kendi kartina iade
 * cikaramasin.
 */
export async function approveRefundAction(
  _prev: OrderAdminState,
  formData: FormData,
): Promise<OrderAdminState> {
  let admin: Awaited<ReturnType<typeof requireAdmin>>;
  try {
    admin = await requireAdmin();
  } catch (error) {
    const friendly = authGuardMessage(error);
    if (friendly) return { status: "error", ...friendly };
    throw error;
  }

  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // isAdmin=true: bu step-up admin oturumuna karsi dogrulanmali
  // (bkz. packages/core/src/auth/stepup.ts). Eksikken her
  // zaman UnauthorizedError'a dusuyordu.
  let stepUp: { sessionId: string; userId: string };
  try {
    stepUp = await requireStepUp(true);
  } catch (error) {
    const friendly = authGuardMessage(error);
    if (friendly) return { status: "error", ...friendly };
    throw error;
  }

  const parsed = refundSchema.safeParse({
    orderId: formData.get("orderId"),
    amount: formData.get("amount"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Lutfen formu kontrol edin.",
    };
  }

  const { orderId, amount, reason } = parsed.data;

  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        grandTotal: true,
        paymentMethod: true,
        payments: {
          where: { status: "CAPTURED" },
          select: { id: true, providerPaymentId: true, amount: true },
          take: 1,
        },
        refunds: { select: { amount: true } },
      },
    });

    if (!order) return { status: "error", message: "Siparis bulunamadi." };

    const requested = new Prisma.Decimal(amount);

    // TOPLAM IADE KONTROLU.
    // Onceki kismi iadelerle birlikte siparis tutarini
    // ASAMAZ. Bu kontrol olmasaydi arka arkaya iade
    // cikarilarak isletmeden para sizdirilabilirdi.
    const alreadyRefunded = order.refunds.reduce(
      (sum, r) => sum.add(r.amount),
      new Prisma.Decimal(0),
    );

    if (alreadyRefunded.add(requested).greaterThan(order.grandTotal)) {
      const remaining = order.grandTotal.sub(alreadyRefunded);
      return {
        status: "error",
        message: `Iade tutari siparis tutarini asiyor. Kalan iade edilebilir: ${remaining.toFixed(2)} TL`,
      };
    }

    if (requested.lessThanOrEqualTo(0)) {
      return { status: "error", message: "Iade tutari sifirdan buyuk olmali." };
    }

    // --- Kart odemesi: iyzico'dan iade ---
    if (order.paymentMethod === "CARD") {
      const payment = order.payments[0];

      if (!payment?.providerPaymentId) {
        return {
          status: "error",
          message: "Odeme kaydi bulunamadi. Manuel iade gerekiyor.",
        };
      }

      const result = await iyzicoRefund(
        payment.providerPaymentId,
        requested.toFixed(2),
        order.orderNumber,
        ip,
      );

      if (!result.ok) {
        await logSecurityEvent({
          type: "REFUND_EVENT",
          userId: admin.user.id,
          ipAddress: ip,
          userAgent,
          detail: `Iade BASARISIZ — siparis ${order.orderNumber}: ${result.errorCode ?? "-"}`,
        });
        return { status: "error", message: result.message };
      }
    }
    // Havale ile odenen siparislerde para iadesi banka
    // uzerinden ELLE yapilir; sistem yalnizca kayit tutar.

    const isFullRefund = alreadyRefunded
      .add(requested)
      .greaterThanOrEqualTo(order.grandTotal);

    await prisma.refund.create({
      data: {
        orderId: order.id,
        amount: requested,
        reason: reason.slice(0, 500),
        approvedBy: admin.user.id,
        approvedAt: new Date(),
        completedAt: new Date(),
      },
    });

    // Tam iade yapildiysa siparis durumu da degisir.
    if (isFullRefund && canTransition(order.status, "REFUNDED")) {
      const result = await transitionOrder({
        orderId: order.id,
        to: "REFUNDED",
        actorId: admin.user.id,
        note: reason.slice(0, 400),
      });

      if (result.ok) {
        await sendOrderStatusEmail(result.eventId).catch(() => {});
      }
    } else {
      await prisma.order.update({
        where: { id: order.id },
        data: { paymentStatus: "PARTIALLY_REFUNDED" },
      });
    }

    await logSecurityEvent({
      type: "REFUND_EVENT",
      userId: admin.user.id,
      ipAddress: ip,
      userAgent,
      detail: `Iade yapildi — siparis ${order.orderNumber}, tutar ${requested.toFixed(2)}`,
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "REFUND_APPROVED",
      entityType: "Order",
      entityId: order.id,
      newValue: {
        orderNumber: order.orderNumber,
        amount: requested.toFixed(2),
        fullRefund: isFullRefund,
        reason,
      },
      ipAddress: ip,
      userAgent,
    });

    // Step-up tuketilir: tek sifre girisiyle arka arkaya
    // birden fazla iade cikarilamaz.
    await consumeStepUp(stepUp.sessionId);

    revalidatePath("/siparisler");
    return {
      status: "success",
      message: `${requested.toFixed(2)} TL iade edildi.`,
    };
  } catch (error) {
    console.error("[approve-refund] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  TALEBI REDDET
// ============================================================

/**
 * Iptal veya iade talebini reddeder; siparis onceki
 * surecine geri doner.
 */
export async function rejectRequestAction(
  _prev: OrderAdminState,
  formData: FormData,
): Promise<OrderAdminState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const orderId = String(formData.get("orderId") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!orderId || orderId.length > 40 || note.length < 3) {
    return { status: "error", message: "Red gerekcesi girin." };
  }

  try {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, shippedAt: true, deliveredAt: true },
    });

    if (!order) return { status: "error", message: "Siparis bulunamadi." };

    if (
      order.status !== "CANCEL_REQUESTED" &&
      order.status !== "REFUND_REQUESTED"
    ) {
      return { status: "error", message: "Bekleyen bir talep yok." };
    }

    // Siparisin talep oncesi durumuna dondurulmesi.
    // Kargo ve teslim tarihlerine bakarak dogru duraga
    // geri gonderiyoruz.
    const target: OrderStatus = order.deliveredAt
      ? "DELIVERED"
      : order.shippedAt
        ? "SHIPPED"
        : "PREPARING";

    const result = await transitionOrder({
      orderId,
      to: target,
      actorId: admin.user.id,
      note: `Talep reddedildi: ${note.slice(0, 400)}`,
    });

    if (!result.ok) return { status: "error", message: result.message };

    await logAuditEvent({
      actorId: admin.user.id,
      action: "ORDER_REQUEST_REJECTED",
      entityType: "Order",
      entityId: orderId,
      oldValue: { status: result.from },
      newValue: { status: target, note },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/siparisler");
    return { status: "success", message: "Talep reddedildi." };
  } catch (error) {
    console.error("[reject-request] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}