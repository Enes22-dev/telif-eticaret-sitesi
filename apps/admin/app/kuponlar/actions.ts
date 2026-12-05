"use server";

import { prisma, Prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  requireAdmin,
  normalizeCouponCode,
  getClientIp,
  getUserAgent,
  logAuditEvent,
} from "@telif-eticaret/core";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  --- KUPON ---
//  listCoupons({ query?, page?, includeArchived? })
//  createCouponAction(_, fd)   name="code" "discountType" "discountValue"
//                              "minOrderAmount" "maxDiscount" "usageLimit"
//                              "perUserLimit" "startsAt" "expiresAt" "isActive"
//  updateCouponAction(_, fd)   yukaridakiler + name="id"
//  archiveCouponAction(_, fd)  name="id"
//
//  --- DASHBOARD ---
//  getDashboardMetrics()
//  getLowStockVariants(threshold?)
//  getTopProducts(days?)
// ============================================================

export type CouponAdminState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      fieldErrors?: Record<string, string[]>;
    }
  | { status: "success"; message: string };

const GENERIC_ERROR = "Islem tamamlanamadi.";
const PAGE_SIZE = 25;
const MAX_PAGE = 200;

// ============================================================
//  KUPON SEMASI
// ============================================================

const couponSchema = z
  .object({
    // Kupon kodu: buyuk harf, rakam, tire. Bosluk ve ozel
    // karakter yok — musteri elle yazarken hata yapmasin.
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, "Kod en az 3 karakter.")
      .max(50)
      .regex(/^[A-Z0-9-]+$/, "Kod yalnizca harf, rakam ve tire icerebilir."),

    discountType: z.enum(["PERCENTAGE", "FIXED_AMOUNT"]),

    discountValue: z
      .string()
      .trim()
      .regex(/^\d{1,8}([.,]\d{1,2})?$/, "Gecerli bir deger girin.")
      .transform((v) => v.replace(",", ".")),

    minOrderAmount: z
      .string()
      .trim()
      .regex(/^\d{0,8}([.,]\d{1,2})?$/, "Gecerli bir tutar girin.")
      .transform((v) => v.replace(",", "."))
      .optional()
      .or(z.literal("")),

    maxDiscount: z
      .string()
      .trim()
      .regex(/^\d{0,8}([.,]\d{1,2})?$/, "Gecerli bir tutar girin.")
      .transform((v) => v.replace(",", "."))
      .optional()
      .or(z.literal("")),

    usageLimit: z.coerce.number().int().min(1).max(1_000_000).optional(),
    perUserLimit: z.coerce.number().int().min(1).max(100).default(1),

    startsAt: z.coerce.date().optional(),
    expiresAt: z.coerce.date().optional(),

    isActive: z.boolean().default(true),
  })
  .refine(
    (d) =>
      d.discountType !== "PERCENTAGE" ||
      (Number(d.discountValue) > 0 && Number(d.discountValue) <= 100),
    { message: "Yuzde indirim 1-100 arasinda olmali.", path: ["discountValue"] },
  )
  .refine(
    (d) => !d.startsAt || !d.expiresAt || d.startsAt < d.expiresAt,
    { message: "Bitis tarihi baslangictan sonra olmali.", path: ["expiresAt"] },
  )
  .refine(
    // MADDE 6.2 — Yuzde indirimde tavan ZORUNLU.
    // Tavansiz %50 indirim, 100.000 TL'lik sepette 50.000 TL
    // eder. Kampanya kontrolden cikar.
    (d) => d.discountType !== "PERCENTAGE" || (d.maxDiscount && Number(d.maxDiscount) > 0),
    {
      message: "Yuzde indirimde ust sinir zorunludur.",
      path: ["maxDiscount"],
    },
  );

function fieldErrorsOf(error: { flatten: () => { fieldErrors: unknown } }) {
  return error.flatten().fieldErrors as Record<string, string[]>;
}

function toDecimalOrNull(v: string | undefined): Prisma.Decimal | null {
  if (!v || v === "") return null;
  return new Prisma.Decimal(v);
}

// ============================================================
//  KUPON — LISTELE
// ============================================================

export async function listCoupons(
  input: { query?: string; page?: number; includeArchived?: boolean } = {},
) {
  await requireAdmin();

  const page = Math.min(Math.max(1, Math.floor(input.page ?? 1)), MAX_PAGE);
  const query = (input.query ?? "").trim().slice(0, 50);

  const where: Prisma.CouponWhereInput = {
    ...(input.includeArchived ? {} : { deletedAt: null }),
    ...(query
      ? { code: { contains: query.toUpperCase(), mode: "insensitive" } }
      : {}),
  };

  const [coupons, total] = await Promise.all([
    prisma.coupon.findMany({
      where,
      select: {
        id: true,
        code: true,
        discountType: true,
        discountValue: true,
        minOrderAmount: true,
        maxDiscount: true,
        usageLimit: true,
        usageCount: true,
        perUserLimit: true,
        startsAt: true,
        expiresAt: true,
        isActive: true,
        deletedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.coupon.count({ where }),
  ]);

  const now = new Date();

  return {
    coupons: coupons.map((c) => ({
      ...c,
      discountValue: c.discountValue.toFixed(2),
      minOrderAmount: c.minOrderAmount?.toFixed(2) ?? null,
      maxDiscount: c.maxDiscount?.toFixed(2) ?? null,
      // Arayuz durum rozeti gostersin.
      isExpired: c.expiresAt !== null && c.expiresAt < now,
      isExhausted: c.usageLimit !== null && c.usageCount >= c.usageLimit,
      remainingUses:
        c.usageLimit !== null ? Math.max(0, c.usageLimit - c.usageCount) : null,
    })),
    total,
    page,
    pageCount: Math.ceil(total / PAGE_SIZE),
  };
}

// ============================================================
//  KUPON — OLUSTUR
// ============================================================

function parseCouponForm(formData: FormData) {
  return couponSchema.safeParse({
    code: formData.get("code"),
    discountType: formData.get("discountType"),
    discountValue: formData.get("discountValue"),
    minOrderAmount: formData.get("minOrderAmount") ?? "",
    maxDiscount: formData.get("maxDiscount") ?? "",
    usageLimit: formData.get("usageLimit") || undefined,
    perUserLimit: formData.get("perUserLimit") ?? 1,
    startsAt: formData.get("startsAt") || undefined,
    expiresAt: formData.get("expiresAt") || undefined,
    isActive: formData.get("isActive") !== "off",
  });
}

export async function createCouponAction(
  _prev: CouponAdminState,
  formData: FormData,
): Promise<CouponAdminState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const parsed = parseCouponForm(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lutfen formu kontrol edin.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const d = parsed.data;

  try {
    const created = await prisma.coupon.create({
      data: {
        code: normalizeCouponCode(d.code),
        discountType: d.discountType,
        discountValue: new Prisma.Decimal(d.discountValue),
        minOrderAmount: toDecimalOrNull(d.minOrderAmount),
        maxDiscount: toDecimalOrNull(d.maxDiscount),
        usageLimit: d.usageLimit ?? null,
        perUserLimit: d.perUserLimit,
        startsAt: d.startsAt ?? null,
        expiresAt: d.expiresAt ?? null,
        isActive: d.isActive,
      },
      select: { id: true, code: true },
    });

    // MADDE 5.1 — Kupon olusturma para etkisi olan bir islemdir.
    await logAuditEvent({
      actorId: admin.user.id,
      action: "COUPON_CREATED",
      entityType: "Coupon",
      entityId: created.id,
      newValue: {
        code: created.code,
        type: d.discountType,
        value: d.discountValue,
        usageLimit: d.usageLimit ?? null,
      },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/kuponlar");
    return { status: "success", message: "Kupon olusturuldu." };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return { status: "error", message: "Bu kupon kodu zaten kullaniliyor." };
    }
    console.error("[create-coupon] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  KUPON — GUNCELLE
// ============================================================

export async function updateCouponAction(
  _prev: CouponAdminState,
  formData: FormData,
): Promise<CouponAdminState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  const parsed = parseCouponForm(formData);

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lutfen formu kontrol edin.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }

  const d = parsed.data;

  try {
    const before = await prisma.coupon.findUnique({
      where: { id },
      select: {
        code: true,
        discountType: true,
        discountValue: true,
        usageLimit: true,
        usageCount: true,
        isActive: true,
      },
    });

    if (!before) return { status: "error", message: "Kupon bulunamadi." };

    // Kullanim limiti mevcut kullanim sayisinin ALTINA
    // dusurulemez. Aksi halde sayac limitin ustunde kalir
    // ve dogrulama mantigi tutarsiz davranir.
    if (d.usageLimit !== undefined && d.usageLimit < before.usageCount) {
      return {
        status: "error",
        message: `Bu kupon ${before.usageCount} kez kullanilmis. Limit bunun altina dusurulemez.`,
      };
    }

    const updated = await prisma.coupon.update({
      where: { id },
      data: {
        code: normalizeCouponCode(d.code),
        discountType: d.discountType,
        discountValue: new Prisma.Decimal(d.discountValue),
        minOrderAmount: toDecimalOrNull(d.minOrderAmount),
        maxDiscount: toDecimalOrNull(d.maxDiscount),
        usageLimit: d.usageLimit ?? null,
        perUserLimit: d.perUserLimit,
        startsAt: d.startsAt ?? null,
        expiresAt: d.expiresAt ?? null,
        isActive: d.isActive,
      },
      select: {
        code: true,
        discountType: true,
        discountValue: true,
        usageLimit: true,
        isActive: true,
      },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "COUPON_UPDATED",
      entityType: "Coupon",
      entityId: id,
      oldValue: {
        ...before,
        discountValue: before.discountValue.toFixed(2),
      },
      newValue: {
        ...updated,
        discountValue: updated.discountValue.toFixed(2),
      },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/kuponlar");
    return { status: "success", message: "Kupon guncellendi." };
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return { status: "error", message: "Bu kupon kodu zaten kullaniliyor." };
    }
    console.error("[update-coupon] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

/**
 * Kuponu arsivler.
 *
 * MADDE 6.1 — Fiziksel silme YOK: CouponUsage kayitlari
 * bu kupona baglidir ve gecmis siparislerin indirim
 * gecmisini olusturur.
 */
export async function archiveCouponAction(
  _prev: CouponAdminState,
  formData: FormData,
): Promise<CouponAdminState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const id = String(formData.get("id") ?? "");
  if (!id || id.length > 40) return { status: "error", message: GENERIC_ERROR };

  try {
    const coupon = await prisma.coupon.findUnique({
      where: { id },
      select: { code: true },
    });

    if (!coupon) return { status: "error", message: "Kupon bulunamadi." };

    await prisma.$transaction([
      prisma.coupon.update({
        where: { id },
        data: { deletedAt: new Date(), isActive: false },
      }),
      // Sepetlerde uygulanmis halini de kaldir.
      prisma.cart.updateMany({
        where: { couponId: id },
        data: { couponId: null },
      }),
    ]);

    await logAuditEvent({
      actorId: admin.user.id,
      action: "COUPON_ARCHIVED",
      entityType: "Coupon",
      entityId: id,
      oldValue: { code: coupon.code },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/kuponlar");
    return { status: "success", message: "Kupon arsivlendi." };
  } catch (error) {
    console.error("[archive-coupon] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  DASHBOARD METRIKLERI
// ============================================================

/**
 * Ozet metrikler.
 *
 * IPTAL ve IADE edilen siparisler ciroya DAHIL EDILMEZ:
 * gercekte gerceklesmemis satislari raporlamak yanlis
 * karar aldirir.
 */
export async function getDashboardMetrics() {
  await requireAdmin();

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const REVENUE_STATUSES = [
    "PAID",
    "PREPARING",
    "SHIPPED",
    "DELIVERED",
  ] as const;

  const [
    todayOrders,
    todayRevenue,
    monthOrders,
    monthRevenue,
    pendingPayment,
    needsAction,
    totalCustomers,
  ] = await Promise.all([
    prisma.order.count({
      where: {
        createdAt: { gte: todayStart },
        status: { in: [...REVENUE_STATUSES] },
        deletedAt: null,
      },
    }),
    prisma.order.aggregate({
      where: {
        createdAt: { gte: todayStart },
        status: { in: [...REVENUE_STATUSES] },
        deletedAt: null,
      },
      _sum: { grandTotal: true },
    }),
    prisma.order.count({
      where: {
        createdAt: { gte: monthStart },
        status: { in: [...REVENUE_STATUSES] },
        deletedAt: null,
      },
    }),
    prisma.order.aggregate({
      where: {
        createdAt: { gte: monthStart },
        status: { in: [...REVENUE_STATUSES] },
        deletedAt: null,
      },
      _sum: { grandTotal: true },
    }),
    // Havale bekleyenler: yoneticinin mutabakat yapmasi gereken
    // siparisler.
    prisma.order.count({
      where: {
        status: "PENDING_PAYMENT",
        paymentMethod: "BANK_TRANSFER",
        bankTransferDeclaredAt: { not: null },
        deletedAt: null,
      },
    }),
    // Islem bekleyen talepler.
    prisma.order.count({
      where: {
        status: { in: ["PAID", "CANCEL_REQUESTED", "REFUND_REQUESTED"] },
        deletedAt: null,
      },
    }),
    prisma.user.count({ where: { role: "USER", isAnonymized: false } }),
  ]);

  return {
    today: {
      orders: todayOrders,
      revenue: (todayRevenue._sum.grandTotal ?? new Prisma.Decimal(0)).toFixed(2),
    },
    month: {
      orders: monthOrders,
      revenue: (monthRevenue._sum.grandTotal ?? new Prisma.Decimal(0)).toFixed(2),
    },
    pendingBankTransfers: pendingPayment,
    needsAction,
    totalCustomers,
  };
}

/**
 * Stogu azalan varyantlar.
 *
 * Yoneticinin tedarik planlamasi icin. Esik disaridan
 * verilebilir ama makul bir ust sinira baglanir.
 */
export async function getLowStockVariants(threshold = 5) {
  await requireAdmin();

  const safeThreshold = Math.min(Math.max(0, Math.floor(threshold)), 100);

  const variants = await prisma.productVariant.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      stock: { lte: safeThreshold },
      product: { deletedAt: null, isActive: true },
    },
    select: {
      id: true,
      sku: true,
      name: true,
      stock: true,
      product: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { stock: "asc" },
    take: 50,
  });

  return variants;
}

/**
 * En cok satan urunler.
 *
 * OrderItem uzerinden hesaplanir; yalnizca gerceklesen
 * satislar sayilir.
 */
export async function getTopProducts(days = 30) {
  await requireAdmin();

  const safeDays = Math.min(Math.max(1, Math.floor(days)), 365);
  const since = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);

  const rows = await prisma.orderItem.groupBy({
    by: ["productName"],
    where: {
      order: {
        createdAt: { gte: since },
        status: { in: ["PAID", "PREPARING", "SHIPPED", "DELIVERED"] },
        deletedAt: null,
      },
    },
    _sum: { quantity: true, lineTotal: true },
    orderBy: { _sum: { quantity: "desc" } },
    take: 10,
  });

  return rows.map((r) => ({
    productName: r.productName,
    quantity: r._sum.quantity ?? 0,
    revenue: (r._sum.lineTotal ?? new Prisma.Decimal(0)).toFixed(2),
  }));
}

/**
 * Son 14 gunluk gunluk satis serisi — grafik icin.
 */
export async function getSalesSeries(days = 14) {
  await requireAdmin();

  const safeDays = Math.min(Math.max(1, Math.floor(days)), 90);
  const since = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);

  const orders = await prisma.order.findMany({
    where: {
      createdAt: { gte: since },
      status: { in: ["PAID", "PREPARING", "SHIPPED", "DELIVERED"] },
      deletedAt: null,
    },
    select: { createdAt: true, grandTotal: true },
  });

  // Gun bazinda topluyoruz. groupBy ile tarih kirpma
  // Prisma'da dogrudan yapilamadigi icin bellekte
  // hesapliyoruz; gun sayisi sinirli oldugu icin maliyeti dusuk.
  const byDay = new Map<string, { orders: number; revenue: Prisma.Decimal }>();

  for (const order of orders) {
    const key = order.createdAt.toISOString().slice(0, 10);
    const current = byDay.get(key) ?? {
      orders: 0,
      revenue: new Prisma.Decimal(0),
    };
    byDay.set(key, {
      orders: current.orders + 1,
      revenue: current.revenue.add(order.grandTotal),
    });
  }

  // Bos gunler de seride yer alsin; grafik kesintisiz olsun.
  const series: { date: string; orders: number; revenue: string }[] = [];

  for (let i = safeDays - 1; i >= 0; i--) {
    const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000)
      .toISOString()
      .slice(0, 10);
    const entry = byDay.get(date);
    series.push({
      date,
      orders: entry?.orders ?? 0,
      revenue: (entry?.revenue ?? new Prisma.Decimal(0)).toFixed(2),
    });
  }

  return series;
}