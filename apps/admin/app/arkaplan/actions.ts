"use server";

import { prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import {
  requireAdmin,
  imageUrlSchema,
  getHomeBackground,
  HOME_BACKGROUND_KEY,
  DEFAULT_HOME_BACKGROUND,
  getClientIp,
  getUserAgent,
  logAuditEvent,
} from "@telif-eticaret/core";

// ============================================================
//  ARKA PLAN AYARI
//
//  Giris ekraninin (kartlarin gorundugu sayfa) arka plani.
//  Adres SiteSetting tablosunda tutulur; koda gomulu degildir.
//
//  ARAYUZ SOZLESMESI
//    saveBackgroundAction(_, fd)   name="imageUrl"
//    resetBackgroundAction(fd)     (alan yok)
//    readBackground()
// ============================================================

export type BackgroundState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

export type ActionResult = { ok: boolean; message: string };

const GENERIC_ERROR = "İşlem tamamlanamadı. Lütfen tekrar deneyin.";

export async function readBackground(): Promise<{
  current: string;
  isDefault: boolean;
}> {
  await requireAdmin();

  const current = await getHomeBackground();
  return { current, isDefault: current === DEFAULT_HOME_BACKGROUND };
}

export async function saveBackgroundAction(
  _prev: BackgroundState,
  formData: FormData,
): Promise<BackgroundState> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // MADDE 1.9 — Adres kendi medya alanimizdan olmali.
  // Serbest birakilsaydi sitenin girisine ucuncu taraf bir
  // gorsel gomulebilir, o sunucu her ziyaretciyi gorebilirdi.
  const parsed = imageUrlSchema.safeParse(formData.get("imageUrl") ?? "");

  if (!parsed.success) {
    return {
      status: "error",
      message:
        "Görsel adresi kendi medya kütüphanemizden olmalı. Medya sayfasından URL kopyalayın.",
    };
  }

  const url = (parsed.data ?? "").trim();

  if (!url) {
    return { status: "error", message: "Görsel adresi boş olamaz." };
  }

  try {
    const before = await getHomeBackground();

    // upsert: ayar ilk kez kaydediliyorsa satir yok.
    await prisma.siteSetting.upsert({
      where: { key: HOME_BACKGROUND_KEY },
      create: { key: HOME_BACKGROUND_KEY, value: url, updatedAt: new Date() },
      update: { value: url, updatedAt: new Date() },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "SETTING_UPDATED",
      entityType: "SiteSetting",
      entityId: HOME_BACKGROUND_KEY,
      oldValue: { value: before },
      newValue: { value: url },
      ipAddress: ip,
      userAgent,
    });

    // Giris ekrani onbellekten servis ediliyor; degisiklik
    // hemen gorunsun diye tazeliyoruz.
    revalidatePath("/", "layout");
    revalidatePath("/arkaplan");

    return { status: "success", message: "Arka plan güncellendi." };
  } catch (error) {
    console.error("[background:save] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

/** Varsayilan gorsele doner — yanlis bir adres girildiginde cikis yolu. */
export async function resetBackgroundAction(): Promise<ActionResult> {
  const admin = await requireAdmin();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  try {
    await prisma.siteSetting.deleteMany({
      where: { key: HOME_BACKGROUND_KEY },
    });

    await logAuditEvent({
      actorId: admin.user.id,
      action: "SETTING_UPDATED",
      entityType: "SiteSetting",
      entityId: HOME_BACKGROUND_KEY,
      newValue: { value: DEFAULT_HOME_BACKGROUND, reset: true },
      ipAddress: ip,
      userAgent,
    });

    revalidatePath("/", "layout");
    revalidatePath("/arkaplan");

    return { ok: true, message: "Varsayılan arka plana dönüldü." };
  } catch (error) {
    console.error("[background:reset] Hata:", error);
    return { ok: false, message: GENERIC_ERROR };
  }
}
