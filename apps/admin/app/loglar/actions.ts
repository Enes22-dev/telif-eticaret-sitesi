"use server";

import { prisma } from "@telif-eticaret/db";
import type { SecurityEventType } from "@telif-eticaret/db";
import { z } from "zod";
import { requireAdmin } from "@telif-eticaret/core";

// ============================================================
//  LOG GORUNTULEME — MADDE 5 / MADDE 10
//
//  Yalnizca OKUMA. Silme veya duzenleme action'i BILINCLI
//  OLARAK YOKTUR: loglar append-only'dir ve DB trigger'i
//  UPDATE/DELETE islemlerini engeller. Fonksiyonun hic var
//  olmamasi, "var ama kontrol ediyor" olmasindan guvenlidir.
// ============================================================

// MADDE 16.2 — Kaynak tuketimi siniri.
const PAGE_SIZE = 50;
const MAX_PAGE = 200; // 10.000 kayit tavani

const filterSchema = z.object({
  page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
  actorId: z.string().max(40).optional(),
  entityType: z.string().max(50).optional(),
  entityId: z.string().max(40).optional(),
  action: z.string().max(60).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export type LogFilter = z.input<typeof filterSchema>;

// ============================================================
//  ADMIN AUDIT LOG
// ============================================================

export async function listAuditLogs(input: LogFilter = {}) {
  await requireAdmin();

  const parsed = filterSchema.safeParse(input);
  const f = parsed.success ? parsed.data : { page: 1 };

  const where = {
    ...(f.actorId ? { actorId: f.actorId } : {}),
    ...(f.entityType ? { entityType: f.entityType } : {}),
    ...(f.entityId ? { entityId: f.entityId } : {}),
    ...(f.action ? { action: f.action } : {}),
    ...(f.from || f.to
      ? {
          createdAt: {
            ...(f.from ? { gte: f.from } : {}),
            ...(f.to ? { lte: f.to } : {}),
          },
        }
      : {}),
  };

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        oldValue: true,
        newValue: true,
        ipAddress: true,
        createdAt: true,
        // userAgent BILINCLI OLARAK secilmiyor: listede yer
        // kaplar ve bir isе yaramaz. Gerekirse detay
        // gorunumunde ayrica cekilir.
        actor: {
          select: { id: true, email: true, fullName: true, role: true },
        },
      },
      orderBy: { createdAt: "desc" },
      skip: (f.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return { logs, total, page: f.page, pageCount: Math.ceil(total / PAGE_SIZE) };
}

/** Filtre acilir menuleri icin: sistemde gecen benzersiz eylemler. */
export async function listAuditActions(): Promise<string[]> {
  await requireAdmin();

  const rows = await prisma.auditLog.findMany({
    distinct: ["action"],
    select: { action: true },
    orderBy: { action: "asc" },
    take: 100,
  });

  return rows.map((r) => r.action);
}

// ============================================================
//  GUVENLIK OLAY LOGU
// ============================================================

const securityFilterSchema = z.object({
  page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
  type: z
    .enum([
      "LOGIN_FAILED",
      "LOGIN_SUCCESS",
      "ACCOUNT_LOCKED",
      "UNAUTHORIZED_ACCESS",
      "PASSWORD_RESET_REQUESTED",
      "PASSWORD_CHANGED",
      "TWO_FACTOR_FAILED",
      "RATE_LIMIT_EXCEEDED",
      "PAYMENT_EVENT",
      "REFUND_EVENT",
      "EMAIL_CHANGED",
      "ACCOUNT_DELETED",
      "ORDER_TRACK_ATTEMPT",
      "COUPON_INVALID_ATTEMPT",
    ])
    .optional(),
  userId: z.string().max(40).optional(),
  ipAddress: z.string().max(45).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export type SecurityFilter = z.input<typeof securityFilterSchema>;

export async function listSecurityEvents(input: SecurityFilter = {}) {
  await requireAdmin();

  const parsed = securityFilterSchema.safeParse(input);
  const f = parsed.success ? parsed.data : { page: 1 };

  const where = {
    ...(f.type ? { type: f.type as SecurityEventType } : {}),
    ...(f.userId ? { userId: f.userId } : {}),
    ...(f.ipAddress ? { ipAddress: f.ipAddress } : {}),
    ...(f.from || f.to
      ? {
          createdAt: {
            ...(f.from ? { gte: f.from } : {}),
            ...(f.to ? { lte: f.to } : {}),
          },
        }
      : {}),
  };

  const [events, total] = await Promise.all([
    prisma.securityEvent.findMany({
      where,
      select: {
        id: true,
        type: true,
        email: true,
        ipAddress: true,
        detail: true,
        createdAt: true,
        user: { select: { id: true, email: true, fullName: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (f.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.securityEvent.count({ where }),
  ]);

  return {
    events,
    total,
    page: f.page,
    pageCount: Math.ceil(total / PAGE_SIZE),
  };
}

// ============================================================
//  OZET — dashboard uyari kutusu icin
// ============================================================

/**
 * Son 24 saatteki supheli olaylari sayar.
 *
 * Bu sayilar dashboard'da gorunur ve yoneticinin bir seyin
 * ters gittigini erken fark etmesini saglar. Ornegin normalde
 * gunde 3-5 olan basarisiz giris sayisinin 400'e cikmasi,
 * kaba kuvvet saldirisinin isaretidir.
 */
export async function getSecuritySummary() {
  await requireAdmin();

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [failedLogins, lockouts, unauthorized, rateLimits, twoFactorFails] =
    await Promise.all([
      prisma.securityEvent.count({
        where: { type: "LOGIN_FAILED", createdAt: { gte: since } },
      }),
      prisma.securityEvent.count({
        where: { type: "ACCOUNT_LOCKED", createdAt: { gte: since } },
      }),
      prisma.securityEvent.count({
        where: { type: "UNAUTHORIZED_ACCESS", createdAt: { gte: since } },
      }),
      prisma.securityEvent.count({
        where: { type: "RATE_LIMIT_EXCEEDED", createdAt: { gte: since } },
      }),
      prisma.securityEvent.count({
        where: { type: "TWO_FACTOR_FAILED", createdAt: { gte: since } },
      }),
    ]);

  return {
    since,
    failedLogins,
    lockouts,
    unauthorized,
    rateLimits,
    twoFactorFails,
  };
}

/**
 * Son 24 saatte en cok basarisiz giris uretilen IP adresleri.
 * Dagitik kaba kuvvet denemelerini gormeye yarar.
 */
export async function getTopFailingIps(limit = 10) {
  await requireAdmin();

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const rows = await prisma.securityEvent.groupBy({
    by: ["ipAddress"],
    where: {
      type: { in: ["LOGIN_FAILED", "TWO_FACTOR_FAILED"] },
      createdAt: { gte: since },
      ipAddress: { not: null },
    },
    _count: { ipAddress: true },
    orderBy: { _count: { ipAddress: "desc" } },
    take: Math.min(limit, 50),
  });

  return rows.map((r) => ({
    ipAddress: r.ipAddress,
    count: r._count.ipAddress,
  }));
}