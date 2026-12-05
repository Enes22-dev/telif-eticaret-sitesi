"use server";

import { prisma, Prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  requireAdmin,
  requireStepUp,
  consumeStepUp,
  authGuardMessage,
  getClientIp,
  getUserAgent,
  logAuditEvent,
} from "@telif-eticaret/core";

// ============================================================
//  SITE AYARLARI
//
//  Bu degerler koda GOMULMEZ. Kargo ucreti degistiginde
//  yeni surum yayinlamak gerekmemeli.
//
//  Ancak bazi ayarlar dogrudan PARA ETKISI tasir
//  (kargo ucreti, ucretsiz kargo esigi) — bunlar step-up
//  auth ister ve audit log'a yazilir.
// ============================================================

export type SettingsState =
  | { status: "idle" }
  | {
      status: "error";
      message: string;
      needsStepUp?: boolean;
      fieldErrors?: Record<string, string[]>;
    }
  | { status: "success"; message: string };

const GENERIC_ERROR = "Islem tamamlanamadi.";

/**
 * Ayar tanimlari.
 *
 * "sensitive" olanlar step-up auth gerektirir: yanlis
 * veya kotu niyetli bir degisiklik dogrudan gelir kaybina
 * yol acar (ornegin kargo ucretini sifirlamak).
 */
const SETTINGS = {
  SHIPPING_FEE: { label: "Kargo ucreti", type: "money", sensitive: true },
  FREE_SHIPPING_THRESHOLD: {
    label: "Ucretsiz kargo esigi",
    type: "money",
    sensitive: true,
  },
  BANK_IBAN: { label: "IBAN", type: "iban", sensitive: true },
  BANK_ACCOUNT_NAME: { label: "Hesap sahibi", type: "text", sensitive: true },

  COMPANY_TITLE: { label: "Firma unvani", type: "text", sensitive: false },
  COMPANY_ADDRESS: { label: "Adres", type: "longtext", sensitive: false },
  COMPANY_TAX_OFFICE: { label: "Vergi dairesi", type: "text", sensitive: false },
  COMPANY_TAX_NUMBER: { label: "Vergi numarasi", type: "text", sensitive: false },
  COMPANY_MERSIS: { label: "MERSIS numarasi", type: "text", sensitive: false },
  COMPANY_PHONE: { label: "Telefon", type: "text", sensitive: false },
  COMPANY_EMAIL: { label: "E-posta", type: "email", sensitive: false },
  COMPANY_WHATSAPP: { label: "WhatsApp", type: "text", sensitive: false },
  COMPANY_INSTAGRAM: { label: "Instagram adresi", type: "url", sensitive: false },
  COMPANY_FACEBOOK: { label: "Facebook adresi", type: "url", sensitive: false },
  ETBIS_URL: { label: "ETBIS dogrulama adresi", type: "url", sensitive: false },

  SHIPPING_DURATION: {
    label: "Teslimat suresi (metin)",
    type: "text",
    sensitive: false,
  },
  RETURN_PERIOD_DAYS: {
    label: "Iade suresi (gun)",
    type: "number",
    sensitive: false,
  },
} as const;

export type SettingKey = keyof typeof SETTINGS;

// ============================================================
//  DOGRULAMA
// ============================================================

const validators: Record<string, z.ZodTypeAny> = {
  money: z
    .string()
    .trim()
    .regex(/^\d{1,8}([.,]\d{1,2})?$/, "Gecerli bir tutar girin.")
    .transform((v) => v.replace(",", ".")),

  // TR IBAN: TR + 24 rakam. Bosluklar temizlenir.
  iban: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s/g, "").toUpperCase())
    .refine((v) => /^TR\d{24}$/.test(v), "Gecerli bir TR IBAN girin."),

  text: z.string().trim().max(200),
  longtext: z.string().trim().max(1000),
  email: z.string().trim().toLowerCase().email("Gecerli bir e-posta girin.").max(254),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((v) => {
      if (!v) return true;
      try {
        return new URL(v).protocol === "https:";
      } catch {
        return false;
      }
    }, "Gecerli bir HTTPS adresi girin."),
  number: z.coerce.number().int().min(0).max(3650),
};

// ============================================================
//  OKUMA
// ============================================================

export async function getSettings(): Promise<Record<string, string>> {
  await requireAdmin();

  const rows = await prisma.siteSetting.findMany({
    select: { key: true, value: true },
  });

  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;

  // Tanimli ama kaydedilmemis ayarlar bos gelsin;
  // arayuz eksik alan gostermesin.
  for (const key of Object.keys(SETTINGS)) {
    if (!(key in map)) map[key] = "";
  }

  return map;
}

/**
 * Musteri tarafinda gorunen ayarlar.
 *
 * requireAdmin YOK — bu bilgiler zaten sitede yayinlanir
 * (satici bilgileri sayfasi, IBAN, kargo ucreti).
 *
 * Ancak allowlist kullaniliyor: ileride eklenecek bir
 * ayar (ornegin bir API anahtari) kazara disari sizmasin.
 */
const PUBLIC_KEYS: SettingKey[] = [
  "SHIPPING_FEE",
  "FREE_SHIPPING_THRESHOLD",
  "BANK_IBAN",
  "BANK_ACCOUNT_NAME",
  "COMPANY_TITLE",
  "COMPANY_ADDRESS",
  "COMPANY_TAX_OFFICE",
  "COMPANY_TAX_NUMBER",
  "COMPANY_MERSIS",
  "COMPANY_PHONE",
  "COMPANY_EMAIL",
  "COMPANY_WHATSAPP",
  "COMPANY_INSTAGRAM",
  "COMPANY_FACEBOOK",
  "ETBIS_URL",
  "SHIPPING_DURATION",
  "RETURN_PERIOD_DAYS",
];

export async function getPublicSettings(): Promise<Record<string, string>> {
  const rows = await prisma.siteSetting.findMany({
    where: { key: { in: PUBLIC_KEYS } },
    select: { key: true, value: true },
  });

  const map: Record<string, string> = {};
  for (const row of rows) map[row.key] = row.value;
  return map;
}

// ============================================================
//  GUNCELLEME
// ============================================================

export async function updateSettingsAction(
  _prev: SettingsState,
  formData: FormData,
): Promise<SettingsState> {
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

  // Hangi alanlar gonderildi?
  const submitted: { key: SettingKey; raw: string }[] = [];

  for (const key of Object.keys(SETTINGS) as SettingKey[]) {
    const value = formData.get(key);
    if (value !== null) {
      submitted.push({ key, raw: String(value) });
    }
  }

  if (submitted.length === 0) {
    return { status: "error", message: "Degisiklik yok." };
  }

  // Hassas ayar varsa step-up ZORUNLU.
  const hasSensitive = submitted.some((s) => SETTINGS[s.key].sensitive);

  let stepUpSessionId: string | null = null;

  if (hasSensitive) {
    try {
      // isAdmin=true — admin oturumuna karsi dogrulanmali.
      const stepUp = await requireStepUp(true);
      stepUpSessionId = stepUp.sessionId;
    } catch (error) {
      const friendly = authGuardMessage(error);
      if (friendly) return { status: "error", ...friendly };
      throw error;
    }
  }

  // --- Dogrulama ---
  const fieldErrors: Record<string, string[]> = {};
  const validated: { key: SettingKey; value: string }[] = [];

  for (const { key, raw } of submitted) {
    const type = SETTINGS[key].type;
    const validator = validators[type];

    // Bos deger: ayari temizlemek mesru bir islem.
    if (raw.trim() === "") {
      validated.push({ key, value: "" });
      continue;
    }

    const parsed = validator.safeParse(raw);

    if (!parsed.success) {
      fieldErrors[key] = [
        parsed.error.issues[0]?.message ?? "Gecersiz deger.",
      ];
      continue;
    }

    validated.push({ key, value: String(parsed.data) });
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Lutfen formu kontrol edin.",
      fieldErrors,
    };
  }

  // Mantik kontrolu: ucretsiz kargo esigi, kargo ucretinden
  // dusuk olamaz — anlamsiz bir yapilandirma olur.
  const fee = validated.find((v) => v.key === "SHIPPING_FEE")?.value;
  const threshold = validated.find(
    (v) => v.key === "FREE_SHIPPING_THRESHOLD",
  )?.value;

  if (fee && threshold && threshold !== "") {
    if (new Prisma.Decimal(threshold).lessThanOrEqualTo(new Prisma.Decimal(fee))) {
      return {
        status: "error",
        message: "Ucretsiz kargo esigi, kargo ucretinden yuksek olmali.",
        fieldErrors: {
          FREE_SHIPPING_THRESHOLD: ["Esik cok dusuk."],
        },
      };
    }
  }

  try {
    // MADDE 5.1 — Eski degerler audit log icin okunur.
    const before = await prisma.siteSetting.findMany({
      where: { key: { in: validated.map((v) => v.key) } },
      select: { key: true, value: true },
    });

    const beforeMap: Record<string, string> = {};
    for (const row of before) beforeMap[row.key] = row.value;

    await prisma.$transaction(
      validated.map((v) =>
        prisma.siteSetting.upsert({
          where: { key: v.key },
          create: { key: v.key, value: v.value },
          update: { value: v.value },
        }),
      ),
    );

    const afterMap: Record<string, string> = {};
    for (const v of validated) afterMap[v.key] = v.value;

    await logAuditEvent({
      actorId: admin.user.id,
      action: "SETTINGS_UPDATED",
      entityType: "SiteSetting",
      entityId: "site",
      oldValue: beforeMap,
      newValue: afterMap,
      ipAddress: ip,
      userAgent,
    });

    if (stepUpSessionId) {
      await consumeStepUp(stepUpSessionId);
    }

    revalidatePath("/ayarlar");
    return {
      status: "success",
      message: `${validated.length} ayar guncellendi.`,
    };
  } catch (error) {
    console.error("[update-settings] Hata:", error);
    return { status: "error", message: GENERIC_ERROR };
  }
}

/** Arayuzun form alanlarini uretmesi icin. */
export async function getSettingDefinitions() {
  await requireAdmin();

  return Object.entries(SETTINGS).map(([key, def]) => ({
    key,
    label: def.label,
    type: def.type,
    sensitive: def.sensitive,
  }));
}