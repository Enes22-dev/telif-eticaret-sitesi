import { prisma } from "@telif-eticaret/db";
import { isCoreLocale } from "../i18n/localize";

// ============================================================
//  KULLANICININ E-POSTA DILI
//
//  User.locale = son kullanilan site dili. Kayitta, her
//  basarili giriste ve her sipariste guncellenir; hesap disi
//  anlarda giden e-postalar (stoga geldi, sepet hatirlatma,
//  guvenlik uyarilari) bu dilde gider.
//
//  Deger YALNIZCA sunucunun cozdugu dilden gelir (proxy'nin
//  yazdigi x-locale); yine de isCoreLocale ile dogrulanir.
// ============================================================

export async function rememberUserLocale(userId: string, locale: string): Promise<void> {
  if (!isCoreLocale(locale)) return;
  try {
    // Degismediyse yazma — her giriste gereksiz UPDATE olmasin.
    await prisma.user.updateMany({
      where: { id: userId, NOT: { locale } },
      data: { locale },
    });
  } catch (error) {
    // Dil tercihi kritik degil; akisi asla kesmez.
    console.error("[user-locale] Guncellenemedi:", error);
  }
}
