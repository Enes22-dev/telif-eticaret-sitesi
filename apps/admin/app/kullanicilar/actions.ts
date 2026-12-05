"use server";

import { prisma } from "@telif-eticaret/db";
import type { Role } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  requireAdmin,
  requireSuperAdmin,
  requireStepUp,
  consumeStepUp,
  authGuardMessage,
  revokeAllUserSessions,
  getClientIp,
  getUserAgent,
  logAuditEvent,
  logSecurityEvent,
} from "@telif-eticaret/core";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  listUsers({ query?, page? })   → okuma, sayfali
//  getUserDetail(userId)          → tek kullanici
//  suspendUserAction(_, fd)       → name="userId", name="reason"
//  unsuspendUserAction(_, fd)     → name="userId"
//  assignRoleAction(_, fd)        → name="userId", name="role"
//                                   (SUPER_ADMIN + step-up gerekir)
//
//  Donen durumlar: "idle" | "error" | "success"
//  needsStepUp true ise sifre dogrulama ekrani gosterilmeli.
// ============================================================

export type AdminActionState =
  | { status: "idle" }
  | { status: "error"; message: string; needsStepUp?: boolean }
  | { status: "success"; message: string };

const GENERIC_ERROR = "Islem tamamlanamadi.";

/** assignRoleAction transaction'i icinde rollback tetiklemek icin. */
class LastSuperAdminError extends Error {}

// MADDE 16.2 — Kaynak tuketimi siniri.
// Client "limit=999999" gonderip tum tabloyu cekemez.
const PAGE_SIZE = 25;
const MAX_PAGE = 400; // 10.000 kayit tavani

// ============================================================
//  LISTELEME
// ============================================================

const listSchema = z.object({
  query: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(MAX_PAGE).default(1),
});

export async function listUsers(input: { query?: string; page?: number } = {}) {
  await requireAdmin();

  const parsed = listSchema.safeParse(input);
  const { query, page } = parsed.success
    ? parsed.data
    : { query: undefined, page: 1 };

  // Arama girdisi Prisma uzerinden parametreli sorguya gider;
  // string birlestirme YOK (MADDE 1.6 — SQL injection).
  //
  // isAnonymized: false — KVKK ile silinmis (anonimlestirilmis)
  // hesaplar listede gorunmemeli. Bu hesaplarin adi/e-postasi
  // zaten "Silinmis Kullanici" / "silinmis-...@anonim.local"
  // gibi anlamsiz degerlere donusturulmustur; listede durmalarinin
  // hicbir faydasi yok, yalnizca "silindi ama hala goruyorum"
  // kafa karisikligina yol aciyordu.
  const where = {
    isAnonymized: false,
    ...(query
      ? {
          OR: [
            { email: { contains: query, mode: "insensitive" as const } },
            { fullName: { contains: query, mode: "insensitive" as const } },
            { phone: { contains: query } },
          ],
        }
      : {}),
  };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      // MADDE 25 — Response security.
      // passwordHash, twoFactorSecret, twoFactorBackupCodes
      // BILINCLI OLARAK secilmiyor. Bunlar hicbir arayuze
      // gitmemeli; kazara eklenmeleri de zor olsun diye
      // select acikca yaziliyor.
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        role: true,
        emailVerified: true,
        isSuspended: true,
        isAnonymized: true,
        twoFactorEnabled: true,
        lockedUntil: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.user.count({ where }),
  ]);

  return {
    users,
    total,
    page,
    pageCount: Math.ceil(total / PAGE_SIZE),
  };
}

export async function getUserDetail(userId: string) {
  await requireAdmin();

  if (!userId || userId.length > 40) return null;

  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      fullName: true,
      phone: true,
      role: true,
      emailVerified: true,
      isSuspended: true,
      isAnonymized: true,
      twoFactorEnabled: true,
      failedLoginAttempts: true,
      lockedUntil: true,
      marketingEmailConsent: true,
      marketingSmsConsent: true,
      createdAt: true,
      _count: { select: { orders: true, sessions: true } },
    },
  });
}

// ============================================================
//  ASKIYA ALMA
// ============================================================

const suspendSchema = z.object({
  userId: z.string().min(1).max(40),
  reason: z.string().trim().min(3).max(500),
});

export async function suspendUserAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  // Oturum suresi dolmus veya yetki yetersizse (ForbiddenError,
  // UnauthorizedError, TwoFactorRequiredError) dostane bir mesaj
  // donuyoruz — aksi halde kullanici "Runtime UnauthorizedError"
  // cokme ekranina duserdi (bkz. authGuardMessage).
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

  const parsed = suspendSchema.safeParse({
    userId: formData.get("userId"),
    reason: formData.get("reason"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Gerekce en az 3 karakter olmali." };
  }

  const { userId, reason } = parsed.data;

  // Kendini askiya alma. Bir yanlislikla tum yonetim
  // erisimini kaybetmeyi onler.
  if (userId === admin.user.id) {
    return { status: "error", message: "Kendi hesabinizi askiya alamazsiniz." };
  }

  try {
    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true, isSuspended: true },
    });

    if (!target) return { status: "error", message: "Kullanici bulunamadi." };
    if (target.isSuspended) {
      return { status: "error", message: "Bu hesap zaten askida." };
    }

    // Yetki hiyerarsisi: ADMIN, baska bir ADMIN veya
    // SUPER_ADMIN'i askiya ALAMAZ. Yoksa bir admin digerini
    // devre disi birakip tek yetkili haline gelebilir.
    if (target.role !== "USER" && admin.user.role !== "SUPER_ADMIN") {
      await logSecurityEvent({
        type: "UNAUTHORIZED_ACCESS",
        userId: admin.user.id,
        ipAddress: ip,
        userAgent,
        detail: "Yonetici hesabini askiya alma denemesi",
      });
      return {
        status: "error",
        message: "Yonetici hesaplarini yalnizca super admin askiya alabilir.",
      };
    }

    await prisma.user.update({
      where: { id: userId },
      data: { isSuspended: true },
    });

    // MADDE 12 — Askiya alinan kullanicinin oturumlari kapatilir.
    // validateSession zaten isSuspended'i kontrol ediyor, ama
    // oturumlari da temizleyerek iz birakmiyoruz.
    const revoked = await revokeAllUserSessions(userId);

    await logAuditEvent({
      actorId: admin.user.id,
      action: "USER_SUSPENDED",
      entityType: "User",
      entityId: userId,
      oldValue: { isSuspended: false },
      newValue: { isSuspended: true, reason, revokedSessions: revoked },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/kullanicilar");
    return { status: "success", message: "Hesap askiya alindi." };
  } catch (error) {
    console.error("[suspend-user] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

export async function unsuspendUserAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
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

  const userId = String(formData.get("userId") ?? "");
  if (!userId || userId.length > 40) {
    return { status: "error", message: GENERIC_ERROR };
  }

  try {
    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, isSuspended: true },
    });

    if (!target) return { status: "error", message: "Kullanici bulunamadi." };
    if (!target.isSuspended) {
      return { status: "error", message: "Bu hesap zaten aktif." };
    }

    if (target.role !== "USER" && admin.user.role !== "SUPER_ADMIN") {
      return {
        status: "error",
        message: "Yonetici hesaplarini yalnizca super admin aktif edebilir.",
      };
    }

    await prisma.user.update({
      where: { id: userId },
      data: { isSuspended: false },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "USER_UNSUSPENDED",
      entityType: "User",
      entityId: userId,
      oldValue: { isSuspended: true },
      newValue: { isSuspended: false },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/kullanicilar");
    return { status: "success", message: "Hesap aktif edildi." };
  } catch (error) {
    console.error("[unsuspend-user] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  ROL ATAMA — MADDE 10
//  Yalnizca SUPER_ADMIN. Ayrica step-up auth gerekir.
// ============================================================

const roleSchema = z.object({
  userId: z.string().min(1).max(40),
  role: z.enum(["USER", "ADMIN", "SUPER_ADMIN"]),
});

export async function assignRoleAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  let admin: Awaited<ReturnType<typeof requireSuperAdmin>>;
  try {
    admin = await requireSuperAdmin();
  } catch (error) {
    const friendly = authGuardMessage(error);
    if (friendly) return { status: "error", ...friendly };
    throw error;
  }

  // MADDE 12 — Step-up: rol atama en kritik islemlerden biri.
  // Oturumu ele geciren biri kendine yetki veremesin.
  let stepUp: { sessionId: string; userId: string };
  try {
    stepUp = await requireStepUp(true);
  } catch (error) {
    const friendly = authGuardMessage(error);
    if (friendly) return { status: "error", ...friendly };
    throw error;
  }

  const parsed = roleSchema.safeParse({
    userId: formData.get("userId"),
    role: formData.get("role"),
  });

  if (!parsed.success) {
    return { status: "error", message: "Gecersiz rol." };
  }

  const { userId, role } = parsed.data;

  // Kendi rolunu degistirme. Super admin kendini USER yapip
  // sistemi yonetici olmadan birakamasin.
  if (userId === admin.user.id) {
    return { status: "error", message: "Kendi rolunuzu degistiremezsiniz." };
  }

  try {
    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, role: true, isAnonymized: true },
    });

    if (!target) return { status: "error", message: "Kullanici bulunamadi." };
    if (target.isAnonymized) {
      return { status: "error", message: "Bu hesap silinmis." };
    }
    if (target.role === role) {
      return { status: "error", message: "Kullanici zaten bu role sahip." };
    }

    // SON SUPER ADMIN KORUMASI — YARIS GUVENLI (A-1).
    //
    // "Once say, sonra dusur" deseni yaris kosuluna acikti: iki
    // super admin ayni anda birbirini dusururse ikisi de count>=2
    // gorur ve sistemde 0 super admin kalir. Cozum:
    //   - Serializable izolasyon: eszamanlı degisiklikler cakisir,
    //     biri geri alinir (P2034).
    //   - Sayim, guncellemeden SONRA yapilir; 0 ise throw → rollback.
    const isDemotingSuperAdmin =
      target.role === "SUPER_ADMIN" && role !== "SUPER_ADMIN";

    try {
      await prisma.$transaction(
        async (tx) => {
          await tx.user.update({
            where: { id: userId },
            data: { role },
          });

          if (isDemotingSuperAdmin) {
            const remaining = await tx.user.count({
              where: {
                role: "SUPER_ADMIN",
                isSuspended: false,
                isAnonymized: false,
              },
            });
            if (remaining < 1) {
              throw new LastSuperAdminError();
            }
          }
        },
        { isolationLevel: "Serializable" },
      );
    } catch (txError) {
      if (txError instanceof LastSuperAdminError) {
        return {
          status: "error",
          message: "Sistemdeki son super admin'in rolu dusurulemez.",
        };
      }
      // Serializable cakismasi — kullanici tekrar denesin.
      if (
        typeof txError === "object" &&
        txError !== null &&
        "code" in txError &&
        txError.code === "P2034"
      ) {
        return {
          status: "error",
          message: "Islem cakisti, lutfen tekrar deneyin.",
        };
      }
      throw txError;
    }

    // MADDE 12 — Yetki degisince oturumlar kapatilir.
    // Yetkisi dusurulen kullanici mevcut oturumuyla yonetim
    // islemlerine devam edemesin; yukseltilen kullanici da
    // yeni yetkiyle temiz bir oturum acsin.
    const revoked = await revokeAllUserSessions(userId);

    await logAuditEvent({
      actorId: admin.user.id,
      action: "ROLE_ASSIGNED",
      entityType: "User",
      entityId: userId,
      oldValue: { role: target.role },
      newValue: { role, revokedSessions: revoked },
      ipAddress: ip,
      userAgent,
    });

    // Step-up tuketilir: tek dogrulamayla arka arkaya
    // birden fazla rol atamasi yapilamaz.
    await consumeStepUp(stepUp.sessionId);

    revalidatePath("/kullanicilar");
    return { status: "success", message: "Rol guncellendi." };
  } catch (error) {
    console.error("[assign-role] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

// ============================================================
//  HESAP KILIDINI ACMA
// ============================================================

export async function unlockUserAction(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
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

  const userId = String(formData.get("userId") ?? "");
  if (!userId || userId.length > 40) {
    return { status: "error", message: GENERIC_ERROR };
  }

  try {
    await prisma.user.updateMany({
      where: { id: userId },
      data: { failedLoginAttempts: 0, lockedUntil: null },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "USER_UNLOCKED",
      entityType: "User",
      entityId: userId,
      newValue: { lockedUntil: null },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/kullanicilar");
    return { status: "success", message: "Hesap kilidi acildi." };
  } catch (error) {
    console.error("[unlock-user] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}