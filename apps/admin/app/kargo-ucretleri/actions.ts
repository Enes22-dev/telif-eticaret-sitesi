"use server";

import { prisma, Prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  requireAdmin,
  getClientIp,
  getUserAgent,
  logAuditEvent,
  isSupportedCountry,
  DOMESTIC_COUNTRY,
  INTERNATIONAL_RATE_KEY,
} from "@telif-eticaret/core";

// ============================================================
//  KARGO UCRETLERI — ULKEYE GORE
//
//  saveShippingRateAction(_, fd)    name="country" "fee" "freeShippingThreshold"
//  deleteShippingRateAction(_, fd)  name="country"
//
//  country: ISO2 (TR HARIC — Turkiye ucreti Ayarlar'da) veya
//  "INTL" (diger tum yurt disi). Hesap mantigi:
//  packages/core/src/shipping/rates.ts
// ============================================================

export type ShippingRateState =
  | { status: "idle" }
  | { status: "error"; message: string; fieldErrors?: Record<string, string[]> }
  | { status: "success"; message: string };

const money = z
  .string()
  .trim()
  .regex(/^\d{1,7}([.,]\d{1,2})?$/, "Geçerli bir tutar girin (ör. 250 veya 249,90).")
  .transform((v) => v.replace(",", "."));

const schema = z.object({
  country: z
    .string()
    .trim()
    .toUpperCase()
    .refine(
      (c) => c === INTERNATIONAL_RATE_KEY || (c !== DOMESTIC_COUNTRY && isSupportedCountry(c)),
      "Ülke seçin. Türkiye ücreti Ayarlar sayfasından değiştirilir.",
    ),
  fee: money,
  freeShippingThreshold: money.optional().or(z.literal("")),
});

export async function listShippingRatesForAdmin() {
  await requireAdmin();

  const [rates, settings] = await Promise.all([
    prisma.shippingRate.findMany({ orderBy: { country: "asc" } }),
    prisma.siteSetting.findMany({
      where: { key: { in: ["SHIPPING_FEE", "FREE_SHIPPING_THRESHOLD"] } },
      select: { key: true, value: true },
    }),
  ]);

  const map = new Map(settings.map((s) => [s.key, s.value]));

  return {
    domestic: {
      fee: map.get("SHIPPING_FEE") ?? null,
      threshold: map.get("FREE_SHIPPING_THRESHOLD") ?? null,
    },
    rates: rates.map((r) => ({
      country: r.country,
      fee: r.fee.toFixed(2),
      freeShippingThreshold: r.freeShippingThreshold?.toFixed(2) ?? null,
      updatedAt: r.updatedAt.toISOString(),
    })),
  };
}

function refresh() {
  revalidatePath("/kargo-ucretleri");
}

export async function saveShippingRateAction(
  _prev: ShippingRateState,
  formData: FormData,
): Promise<ShippingRateState> {
  const admin = await requireAdmin();

  const parsed = schema.safeParse({
    country: formData.get("country") ?? "",
    fee: formData.get("fee") ?? "",
    freeShippingThreshold: formData.get("freeShippingThreshold") ?? "",
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Lütfen formu kontrol edin.",
      fieldErrors: parsed.error.flatten().fieldErrors as Record<string, string[]>,
    };
  }

  const d = parsed.data;
  const fee = new Prisma.Decimal(d.fee);
  const threshold = d.freeShippingThreshold ? new Prisma.Decimal(d.freeShippingThreshold) : null;

  if (threshold !== null && threshold.isZero()) {
    return {
      status: "error",
      message: "Eşik sıfır olamaz — her siparişte ücretsiz kargo için ücreti 0 girin.",
      fieldErrors: { freeShippingThreshold: ["Eşik sıfır olamaz."] },
    };
  }

  try {
    const previous = await prisma.shippingRate.findUnique({
      where: { country: d.country },
      select: { fee: true, freeShippingThreshold: true },
    });

    await prisma.shippingRate.upsert({
      where: { country: d.country },
      create: { country: d.country, fee, freeShippingThreshold: threshold },
      update: { fee, freeShippingThreshold: threshold },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: previous ? "SHIPPING_RATE_UPDATED" : "SHIPPING_RATE_CREATED",
      entityType: "ShippingRate",
      entityId: d.country,
      oldValue: previous
        ? {
            fee: previous.fee.toFixed(2),
            freeShippingThreshold: previous.freeShippingThreshold?.toFixed(2) ?? null,
          }
        : undefined,
      newValue: { fee: fee.toFixed(2), freeShippingThreshold: threshold?.toFixed(2) ?? null },
      ipAddress: await getClientIp(),
      userAgent: await getUserAgent(),
    });

    refresh();
    return { status: "success", message: "Kargo ücreti kaydedildi." };
  } catch (error) {
    console.error("[shipping-rate-save] Hata:", error);
    return { status: "error", message: "İşlem tamamlanamadı." };
  }
}

export async function deleteShippingRateAction(
  _prev: ShippingRateState,
  formData: FormData,
): Promise<ShippingRateState> {
  const admin = await requireAdmin();

  const country = String(formData.get("country") ?? "").trim().toUpperCase();
  if (!country || country.length > 4) return { status: "error", message: "Geçersiz ülke." };

  try {
    const deleted = await prisma.shippingRate.deleteMany({ where: { country } });
    if (deleted.count > 0) {
      await logAuditEvent({
        actorId: admin.user.id,
        action: "SHIPPING_RATE_DELETED",
        entityType: "ShippingRate",
        entityId: country,
        ipAddress: await getClientIp(),
        userAgent: await getUserAgent(),
      });
    }
    refresh();
    return { status: "success", message: "Ülkeye özel ücret kaldırıldı." };
  } catch (error) {
    console.error("[shipping-rate-delete] Hata:", error);
    return { status: "error", message: "İşlem tamamlanamadı." };
  }
}
