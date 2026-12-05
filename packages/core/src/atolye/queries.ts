import { prisma, Prisma } from "@telif-eticaret/db";
import {
  DEFAULT_CORE_LOCALE,
  pickLocalizedRequired,
  type CoreLocale,
} from "../i18n/localize";

// ============================================================
//  ATOLYE — PARCA KATALOGU
//
//  Atolye parcalari AYRI BIR SISTEM DEGIL: her biri normal
//  bir Product kaydi, yalnizca atelierPart alani dolu.
//
//  Bunun anlami: sepet, stok rezervasyonu, siparis, fiyat
//  anlik goruntusu ve yonetim paneli HIC DEGISMEDEN calisir.
//  Ayri bir model kurulsaydi bunlarin hepsi ikinci kez
//  yazilacak ve ikisi zamanla ayrisacakti.
// ============================================================

export type AtelierPartType = "SISE" | "LULE" | "MARPUC" | "SER";

/** Arayuzde gosterilen etiketler. */
export const ATELIER_PART_LABELS: Record<AtelierPartType, string> = {
  SISE: "Şişe",
  LULE: "Lüle",
  MARPUC: "Marpuç",
  SER: "Serş",
};

/** Semadaki dizilim sirasi — asagidan yukariya. */
export const ATELIER_PART_ORDER: AtelierPartType[] = [
  "SISE",
  "LULE",
  "MARPUC",
  "SER",
];

export type AtelierOption = {
  id: string;
  slug: string;
  name: string;
  part: AtelierPartType;
  /** Gosterilecek fiyat — en ucuz varyant. */
  price: string;
  /** Katalog gorseli — sol panelde kucuk kart. */
  imageUrl: string | null;
  /**
   * Sema katmani.
   *
   * Ikinci gorsel varsa o kullanilir: sol paneldeki urun
   * fotografi ile sagdaki semada kullanilan seffaf katman
   * FARKLI gorseller olmali. Yoksa katalog gorseline duser.
   */
  layerUrl: string | null;
  /** Sepete eklenecek varyant. Stogu yoksa null. */
  variantId: string | null;
  inStock: boolean;
};

const SELECT = {
  id: true,
  slug: true,
  name: true,
  nameEn: true,
  nameRu: true,
  nameAr: true,
  atelierPart: true,
  basePrice: true,
  availability: true,
  images: {
    select: { url: true },
    orderBy: { sortOrder: "asc" as const },
    take: 2,
  },
  variants: {
    where: { deletedAt: null, isActive: true },
    select: { id: true, price: true, stock: true },
    orderBy: { price: "asc" as const },
  },
} satisfies Prisma.ProductSelect;

/**
 * Yayindaki tum atolye parcalarini tur bazinda gruplar.
 *
 * Yonetici panelden bir parca eklediginde burada
 * kendiliginden gorunur — kodda liste tutulmuyor.
 */
export async function getAtelierOptions(
  locale: CoreLocale = DEFAULT_CORE_LOCALE,
): Promise<
  Record<AtelierPartType, AtelierOption[]>
> {
  const rows = await prisma.product.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      atelierPart: { not: null },
    },
    select: SELECT,
    orderBy: [{ atelierOrder: "asc" }, { name: "asc" }],
  });

  const grouped: Record<AtelierPartType, AtelierOption[]> = {
    SISE: [],
    LULE: [],
    MARPUC: [],
    SER: [],
  };

  for (const row of rows) {
    const part = row.atelierPart as AtelierPartType | null;
    if (!part) continue;

    // Stogu olan ilk varyant sepete eklenebilir.
    const buyable = row.variants.find((v) => v.stock > 0) ?? null;

    // Satis durumu yoneticinin karari; stok sayisindan
    // bagimsiz olarak parcayi kapatabilir.
    const sellable =
      row.availability === "IN_STOCK" && buyable !== null;

    grouped[part].push({
      id: row.id,
      slug: row.slug,
      name: pickLocalizedRequired(row, "name", locale),
      part,
      price: (row.variants[0]?.price ?? row.basePrice).toFixed(2),
      imageUrl: row.images[0]?.url ?? null,
      layerUrl: row.images[1]?.url ?? row.images[0]?.url ?? null,
      variantId: sellable ? buyable.id : null,
      inStock: sellable,
    });
  }

  return grouped;
}