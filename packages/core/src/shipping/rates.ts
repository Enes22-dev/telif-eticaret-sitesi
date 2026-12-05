import { prisma, Prisma } from "@telif-eticaret/db";

// ============================================================
//  KARGO UCRETI — ULKEYE GORE
//
//  Oncelik:
//    1. Turkiye       → site ayarlari (SHIPPING_FEE /
//                       FREE_SHIPPING_THRESHOLD)
//    2. Diger ulkeler → o ulkeye ozel ShippingRate satiri
//    3.               → "INTL" satiri (diger tum yurt disi)
//    4.               → hicbiri yoksa Turkiye ucreti
//
//  MADDE 1.1 / 6.2 — Ucret HER ZAMAN sunucuda, veritabanindan
//  hesaplanir; istemciden gelen tutar kullanilmaz.
// ============================================================

export const DOMESTIC_COUNTRY = "TR";
/** ShippingRate.country degeri: "diger tum ulkeler". */
export const INTERNATIONAL_RATE_KEY = "INTL";

export type ShippingRule = {
  fee: Prisma.Decimal;
  threshold: Prisma.Decimal | null;
  /** Kuralin nereden geldigi — panel ve hata ayiklama icin. */
  source: "domestic" | "country" | "international";
};

type Db = Pick<typeof prisma, "siteSetting" | "shippingRate">;

function parseMoney(v: string | undefined | null): Prisma.Decimal | null {
  if (!v) return null;
  try {
    const d = new Prisma.Decimal(v);
    return d.isNegative() ? null : d;
  } catch {
    return null;
  }
}

async function domesticRule(db: Db): Promise<ShippingRule> {
  const rows = await db.siteSetting.findMany({
    where: { key: { in: ["SHIPPING_FEE", "FREE_SHIPPING_THRESHOLD"] } },
    select: { key: true, value: true },
  });
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    fee: parseMoney(map.get("SHIPPING_FEE")) ?? new Prisma.Decimal(0),
    threshold: parseMoney(map.get("FREE_SHIPPING_THRESHOLD")),
    source: "domestic",
  };
}

/**
 * Bir ulke icin gecerli kargo kurali. `db` bir islem (tx)
 * olabilir — siparis olusturma ayni islem icinde okur.
 */
export async function getShippingRule(
  country: string,
  db: Db = prisma,
): Promise<ShippingRule> {
  const code = country.toUpperCase();
  if (code === DOMESTIC_COUNTRY) return domesticRule(db);

  const rows = await db.shippingRate.findMany({
    where: { country: { in: [code, INTERNATIONAL_RATE_KEY] } },
    select: { country: true, fee: true, freeShippingThreshold: true },
  });

  const row =
    rows.find((r) => r.country === code) ??
    rows.find((r) => r.country === INTERNATIONAL_RATE_KEY);

  if (!row) return domesticRule(db);

  return {
    fee: row.fee,
    threshold: row.freeShippingThreshold,
    source: row.country === code ? "country" : "international",
  };
}

/**
 * Kurali bir tutara uygular. `amount` INDIRIMLI ara toplam
 * olmali — kuponla esigin altina dusen siparis ucretsiz
 * kargo almasin.
 */
export function applyShippingRule(
  rule: ShippingRule,
  amount: Prisma.Decimal,
): { fee: Prisma.Decimal; amountToFree: Prisma.Decimal | null } {
  if (amount.isZero()) return { fee: new Prisma.Decimal(0), amountToFree: null };

  const free = rule.threshold !== null && amount.greaterThanOrEqualTo(rule.threshold);
  return {
    fee: free ? new Prisma.Decimal(0) : rule.fee,
    amountToFree: rule.threshold !== null && !free ? rule.threshold.sub(amount) : null,
  };
}

/**
 * Sepet asamasinda adres henuz secilmedi: kullanicinin
 * varsayilan (yoksa en son) adresinin ulkesi, adres yoksa TR.
 */
export async function getUserShippingCountry(userId: string): Promise<string> {
  const address = await prisma.address.findFirst({
    where: { userId, deletedAt: null },
    select: { country: true },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  return address?.country ?? DOMESTIC_COUNTRY;
}

export type PublicShippingRate = {
  country: string;
  fee: string;
  freeShippingThreshold: string | null;
};

/** Kargo sayfasi icin yurt disi ucret listesi ("INTL" dahil). */
export async function listShippingRates(): Promise<PublicShippingRate[]> {
  const rows = await prisma.shippingRate.findMany({
    select: { country: true, fee: true, freeShippingThreshold: true },
    orderBy: { country: "asc" },
  });
  return rows.map((r) => ({
    country: r.country,
    fee: r.fee.toFixed(2),
    freeShippingThreshold: r.freeShippingThreshold?.toFixed(2) ?? null,
  }));
}
