"use server";

import { cookies } from "next/headers";
import { z } from "zod";

// ============================================================
//  CEREZ ONAYI — MADDE 7
//
//  YASAL GEREKLILIK:
//  Zorunlu olmayan cerezler, kullanici ACIKCA onay verene
//  kadar YUKLENMEZ. "Siteyi kullanmaya devam ederek kabul
//  etmis sayilirsiniz" gecerli bir riza DEGILDIR.
//
//  Ayrica:
//    - "Reddet" butonu "Kabul et" kadar gorunur olmali
//    - Kategori bazli secim sunulmali
//    - Riza geri alinabilmeli
//    - Riza tarihi kaydedilmeli (denetimde ispat icin)
//
//  NOT: Bu dosya "use server" ile isaretli. Next.js yalnizca
//  ASYNC FONKSIYON disa aktarilmasina izin verir — sabitler
//  ve tipler EXPORT EDILEMEZ. Arayuzde kategori listesi
//  gerekiyorsa bilesenin kendi icinde tanimlanir.
// ============================================================

const CONSENT_COOKIE = "telif-eticaret_cerez_onay";

/** Riza suresi. Sonunda tekrar sorulur. */
const CONSENT_DURATION_DAYS = 180;

/**
 * Politika surumu.
 *
 * Cerez politikasi degistiginde ARTIRILIR. Eski surumle
 * verilmis riza gecersiz sayilir ve banner tekrar gosterilir.
 * Yeni bir izleme aracina eski riza dayanak yapilamaz.
 */
const CONSENT_VERSION = 1;

type ConsentState = {
  necessary: true; // her zaman acik, kapatilamaz
  analytics: boolean;
  marketing: boolean;
  preferences: boolean;
  /** Riza tarihi — KVKK denetiminde ispat icin. */
  decidedAt: string | null;
  version: number;
};

const DEFAULT_CONSENT: ConsentState = {
  necessary: true,
  // VARSAYILAN KAPALI. Onceden isaretli kutu gecerli
  // riza sayilmaz.
  analytics: false,
  marketing: false,
  preferences: false,
  decidedAt: null,
  version: CONSENT_VERSION,
};

const consentSchema = z.object({
  analytics: z.boolean(),
  marketing: z.boolean(),
  preferences: z.boolean(),
});

/**
 * Mevcut rizayi okur.
 *
 * Cerez yoksa, bozuksa veya eski surumdense varsayilan
 * (her sey kapali) doner. Supheli durumda IZLEME YOK.
 */
export async function getConsent(): Promise<ConsentState> {
  const store = await cookies();
  const raw = store.get(CONSENT_COOKIE)?.value;

  if (!raw) return DEFAULT_CONSENT;

  try {
    const parsed = JSON.parse(raw) as Partial<ConsentState>;

    // Surum eskiyse riza gecersiz.
    if (parsed.version !== CONSENT_VERSION) return DEFAULT_CONSENT;

    return {
      necessary: true,
      analytics: parsed.analytics === true,
      marketing: parsed.marketing === true,
      preferences: parsed.preferences === true,
      decidedAt: typeof parsed.decidedAt === "string" ? parsed.decidedAt : null,
      version: CONSENT_VERSION,
    };
  } catch {
    return DEFAULT_CONSENT;
  }
}

/** Banner gosterilmeli mi? */
export async function shouldShowBanner(): Promise<boolean> {
  const consent = await getConsent();
  return consent.decidedAt === null;
}

/**
 * Rizayi kaydeder.
 *
 * ARAYUZ SOZLESMESI:
 *   name="analytics"    (checkbox)
 *   name="marketing"    (checkbox)
 *   name="preferences"  (checkbox)
 *   name="action"       "accept-all" | "reject-all" | "save"
 */
export async function saveConsentAction(
  formData: FormData,
): Promise<{ ok: boolean }> {
  const action = String(formData.get("action") ?? "save");

  let choice: z.infer<typeof consentSchema>;

  if (action === "accept-all") {
    choice = { analytics: true, marketing: true, preferences: true };
  } else if (action === "reject-all") {
    // "Tumunu reddet" butonu, "Tumunu kabul et" kadar
    // erisilebilir olmali. Kullaniciyi kabule zorlayan
    // tasarim (dark pattern) gecerli riza uretmez.
    choice = { analytics: false, marketing: false, preferences: false };
  } else {
    const parsed = consentSchema.safeParse({
      analytics: formData.get("analytics") === "on",
      marketing: formData.get("marketing") === "on",
      preferences: formData.get("preferences") === "on",
    });

    choice = parsed.success
      ? parsed.data
      : { analytics: false, marketing: false, preferences: false };
  }

  const state: ConsentState = {
    necessary: true,
    ...choice,
    decidedAt: new Date().toISOString(),
    version: CONSENT_VERSION,
  };

  const store = await cookies();

  store.set(CONSENT_COOKIE, JSON.stringify(state), {
    // httpOnly DEGIL: istemci tarafi betikler rizayi
    // okuyabilmeli. Icinde hassas veri yok — yalnizca
    // uc adet boolean.
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(Date.now() + CONSENT_DURATION_DAYS * 86400_000),
  });

  return { ok: true };
}

/**
 * Rizayi geri alir.
 *
 * KVKK — riza her zaman geri alinabilmelidir. Cerez
 * politikasi sayfasindan cagrilir.
 */
export async function withdrawConsentAction(): Promise<{ ok: boolean }> {
  const store = await cookies();

  // Riza cerezini sil.
  store.delete(CONSENT_COOKIE);

  // Onceden yuklenmis izleme cerezlerini de temizle.
  // Rizayi geri almak, gecmiste birakilan cerezlerin
  // silinmesini de gerektirir.
  const trackingCookies = ["_ga", "_gid", "_gat", "_fbp", "_fbc"];

  for (const name of trackingCookies) {
    store.delete(name);
  }

  return { ok: true };
}