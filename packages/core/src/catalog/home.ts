import { prisma } from "@telif-eticaret/db";
import {
  AVAILABILITY_LABELS,
  DEFAULT_CORE_LOCALE,
  pickLocalized,
  type CoreLocale,
} from "../i18n/localize";

type ProductAvailability = "IN_STOCK" | "OUT_OF_STOCK" | "UNAVAILABLE" | "SPECIAL_ORDER";

// ============================================================
//  ANA SAYFA KARTLARI
//
//  Kartlar KODDA SABIT DEGIL. Yonetici panelden:
//    - kart acip kapatabilir (isActive)
//    - gorsel degistirebilir (cardImageUrl)
//    - sirayi degistirebilir (homeOrder)
//
//  Kapali kart "Yakinda" gosterir ve TIKLANAMAZ.
// ============================================================

export type HomeCard = {
  id: string;
  name: string;
  description: string | null;
  imageUrl: string | null;
  /** Kapaliysa null — arayuz baglanti olusturmaz. */
  href: string | null;
  /** true → "Yakinda", tiklanamaz. */
  comingSoon: boolean;
};

/**
 * Ana sayfada gosterilecek kartlari doner.
 *
 * KAPALI KARTLAR DA DONER — gizlenmez, "Yakinda" olarak
 * gosterilir. Yonetici bir koleksiyonu tamamen kaldirmak
 * isterse showOnHome'u kapatir.
 */
export async function getHomeCards(
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): Promise<HomeCard[]> {
  const collections = await prisma.collection.findMany({
    where: { deletedAt: null, showOnHome: true },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      descriptionEn: true,
      descriptionRu: true,
      descriptionAr: true,
      cardImageUrl: true,
      imageUrl: true,
      customHref: true,
      isActive: true,
    },
    orderBy: [{ homeOrder: "asc" }, { name: "asc" }],
    take: 12,
  });

  return collections.map((c) => ({
    id: c.id,
    // "Sayfalarımız" icin ceviri alani yok (yalnizca aciklama
    // cevrildi — bkz. migration yorumu); ad her zaman Turkce.
    name: c.name,
    // Kapali kartta ACIKLAMA GOSTERILMEZ. Ne sattigimizi
    // henuz soylemek istemiyorsak, kart da sessiz kalmali.
    description: c.isActive ? pickLocalized(c, "description", locale) : null,
    // Karta ozel gorsel yoksa koleksiyon gorseline duser.
    imageUrl: c.cardImageUrl ?? c.imageUrl,
    // Kapaliysa href YOK — arayuz <div> render eder,
    // klavye sirasina girmez, tiklanamaz.
    href: c.isActive ? (c.customHref || `/koleksiyon/${c.slug}`) : null,
    comingSoon: !c.isActive,
  }));
}

// ============================================================
//  URUN SATIS DURUMU
//
//  MADDE 1.1 — Bu durum yalnizca SUNUCUDA belirlenir.
//  Client'tan gelen hicbir deger satin alinabilirligi
//  degistiremez.
// ============================================================

export type AvailabilityView = {
  /** Musteriye gosterilecek metin. */
  label: string;
  /** Sepete eklenebilir mi? */
  purchasable: boolean;
  /** "Stoga gelince haber ver" butonu gosterilsin mi? */
  showStockAlert: boolean;
  /** Iletisim/teklif butonu gosterilsin mi? */
  showInquiry: boolean;
  /** Arayuz rozet rengi icin. */
  tone: "ok" | "warn" | "muted" | "special";
};

/**
 * Satis durumunu arayuz kararlarina cevirir.
 *
 * hasStock: varyantlardan en az birinde stok var mi?
 *
 * ONEMLI: Yonetici karari stok sayisini EZER.
 * Stokta 40 adet olsa bile durum UNAVAILABLE ise
 * urun satilamaz. Bunun tersi de gecerli degil:
 * IN_STOCK olsa bile stok yoksa satilamaz.
 */
export function resolveAvailability(
  availability: ProductAvailability,
  hasStock: boolean,
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): AvailabilityView {
  const labels = AVAILABILITY_LABELS[locale];

  switch (availability) {
    case "UNAVAILABLE":
      return {
        label: labels.unavailable,
        purchasable: false,
        // Bilinmeyen sureli yokluk — haber verme sozu
        // vermiyoruz, tutamayabiliriz.
        showStockAlert: false,
        showInquiry: true,
        tone: "muted",
      };

    case "OUT_OF_STOCK":
      return {
        label: labels.outOfStock,
        purchasable: false,
        // Gecici yokluk — geri gelecegini biliyoruz.
        showStockAlert: true,
        showInquiry: false,
        tone: "warn",
      };

    case "SPECIAL_ORDER":
      return {
        label: labels.specialOrder,
        // Sepete EKLENMEZ. Ozel siparis stok rezervasyonu
        // yapilamayan bir istir; sepete alinirsa MADDE 4.2'deki
        // stok kilidi calismaz ve teslim edilemeyen siparis
        // olusur. Once iletisim, sonra manuel siparis.
        purchasable: false,
        showStockAlert: false,
        showInquiry: true,
        tone: "special",
      };

    case "IN_STOCK":
    default:
      // Normal satis — karar STOKA birakilir.
      return hasStock
        ? {
            label: labels.inStock,
            purchasable: true,
            showStockAlert: false,
            showInquiry: false,
            tone: "ok",
          }
        : {
            label: labels.outOfStock,
            purchasable: false,
            showStockAlert: true,
            showInquiry: false,
            tone: "warn",
          };
  }
}

/** Yonetici arayuzu icin secenek listesi. */
export const AVAILABILITY_OPTIONS = [
  { value: "IN_STOCK", label: "Satışta (stok takipli)" },
  { value: "OUT_OF_STOCK", label: "Tükendi" },
  { value: "UNAVAILABLE", label: "Şu anda elimizde bulunmuyor" },
  { value: "SPECIAL_ORDER", label: "Özel sipariş" },
] as const;