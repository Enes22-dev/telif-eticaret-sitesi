import { prisma } from "@telif-eticaret/db";
import {
  DEFAULT_CORE_LOCALE,
  pickLocalized,
  pickLocalizedRequired,
  type CoreLocale,
} from "../i18n/localize";

// ============================================================
//  TANITIM PENCERESI (POPUP)
//
//  Ziyaretci tarafinda gosterilecek aktif popup'i getirir.
//  Tarih araligi kontrolu SUNUCUDA yapilir; istemciye
//  gonderilen veri zaten gosterilmeye hazir olandir.
// ============================================================

export type ActivePopup = {
  id: string;
  title: string;
  description: string | null;
  mediaUrl: string;
  mediaType: "IMAGE" | "VIDEO";
  linkUrl: string | null;
  buttonLabel: string | null;
  buttonUrl: string | null;
  delaySeconds: number;
  autoCloseSeconds: number;
};

/**
 * Su an gosterilmesi gereken popup.
 *
 * Kosullar:
 *   - isActive = true
 *   - startsAt bos VEYA gecmis
 *   - endsAt bos VEYA gelecek
 *
 * Birden fazla uygun kayit varsa EN SON GUNCELLENEN alinir.
 * Ayni anda tek popup gosterilir; birden fazlasi ziyaretciyi
 * bogar ve hangisinin oncelikli oldugu belirsizlesir.
 */
export async function getActivePopup(
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): Promise<ActivePopup | null> {
  const now = new Date();

  const popup = await prisma.popup.findFirst({
    where: {
      isActive: true,
      AND: [
        { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
        { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
      ],
    },
    select: {
      id: true,
      title: true,
      titleEn: true,
      titleRu: true,
      titleAr: true,
      description: true,
      descriptionEn: true,
      descriptionRu: true,
      descriptionAr: true,
      mediaUrl: true,
      mediaUrlEn: true,
      mediaUrlRu: true,
      mediaUrlAr: true,
      mediaType: true,
      linkUrl: true,
      buttonLabel: true,
      buttonLabelEn: true,
      buttonLabelRu: true,
      buttonLabelAr: true,
      buttonUrl: true,
      delaySeconds: true,
      autoCloseSeconds: true,
    },
    orderBy: { updatedAt: "desc" },
  });

  if (!popup) return null;

  return {
    id: popup.id,
    title: pickLocalizedRequired(popup, "title", locale),
    description: pickLocalized(popup, "description", locale),
    // Ceviri gorseli yoksa Turkce gorsele duser — her dil icin
    // ayri medya hazirlamak zorunlu degil (bkz. migration yorumu).
    mediaUrl: pickLocalizedRequired(popup, "mediaUrl", locale),
    mediaType: popup.mediaType,
    linkUrl: popup.linkUrl,
    buttonLabel: pickLocalized(popup, "buttonLabel", locale),
    buttonUrl: popup.buttonUrl,
    delaySeconds: popup.delaySeconds,
    autoCloseSeconds: popup.autoCloseSeconds,
  };
}
