import { prisma, Prisma } from "@telif-eticaret/db";

// ============================================================
//  STOK REZERVASYONU — MADDE 4.2
//
//  MIMARI KARAR: Rezervasyon aninda stok DUSURULUR.
//
//  Alternatif tasarim "stogu birak, rezervasyonlari ayri
//  tut, kullanilabilir = stok - rezerve" seklindeydi. Onu
//  SECMEDIK cunku her stok kontrolunde iki tabloyu birlikte
//  okumayi ve kilitlemeyi gerektiriyor; tek bir yerde bu
//  unutulursa asiri satis (overselling) olusur.
//
//  Atomik dusurmede "stock" alani DOGRUDAN kullanilabilir
//  stogu ifade eder. Tek bir kosullu UPDATE ile hem kontrol
//  hem dusurme yapilir; yaris kosulu DB seviyesinde imkansiz
//  hale gelir.
//
//  Karsiligi: odeme tamamlanmazsa stok geri verilmelidir.
//  Bunu iki mekanizma saglar:
//    1. Odeme basarisiz/iptal → aninda releaseReservation()
//    2. Kullanici kayboldu    → suresi dolan rezervasyonlari
//                               temizleyen zamanlanmis is
// ============================================================

/** Kart odemesi icin ayrilan sure. Sonunda stok otomatik serbest kalir. */
export const RESERVATION_TTL_MS = 15 * 60 * 1000;

/**
 * Havale/EFT icin ayrilan sure — 3 gun.
 *
 * Kart odemesi saniyeler icinde tamamlanir; havale gunler
 * surebilir. 15 dakikalik rezervasyon havalede HER ZAMAN dolar,
 * stok geri verilir ve yonetici parayi gordugunde onayladiginda
 * o stok baskasina satilmis olabilir (asiri satis).
 *
 * 3 gun icinde odenmezse stok serbest kalir — "3 gun icinde
 * ode, yoksa yerini kaybet" makul bir kural.
 */
export const BANK_TRANSFER_RESERVATION_TTL_MS = 3 * 24 * 60 * 60 * 1000;

export type ReservationItem = {
  variantId: string;
  quantity: number;
};

export type ReservationResult =
  | { ok: true; reservationIds: string[] }
  | {
      ok: false;
      failedVariantId: string;
      message: string;
      /** Stok yetersizse urun adi; urun satistan kalktiysa yok. */
      productName?: string;
      remaining?: number;
    };

/**
 * Stogu rezerve eder.
 *
 * TRANSACTION ICINDE cagrilmalidir: bir kalem basarisiz
 * olursa oncekilerin de geri alinmasi gerekir.
 *
 * Kalemler variantId'ye gore SIRALANIR. Neden: iki es zamanli
 * siparis ayni iki urunu ters sirada kilitlerse olusan
 * karsilikli bekleme (deadlock) veritabanini tikar.
 * Sabit sira bu riski ortadan kaldirir.
 */
export async function reserveStock(
  tx: Prisma.TransactionClient,
  items: ReservationItem[],
  orderId: string,
  ttlMs: number = RESERVATION_TTL_MS,
): Promise<ReservationResult> {
  const sorted = [...items].sort((a, b) =>
    a.variantId.localeCompare(b.variantId),
  );

  const expiresAt = new Date(Date.now() + ttlMs);
  const reservationIds: string[] = [];

  for (const item of sorted) {
    // ATOMIK KOSULLU DUSURME.
    //
    // where kosulundaki "stock: { gte: quantity }" kritik:
    // guncelleme yalnizca yeterli stok VARSA gerceklesir.
    // "once oku, sonra yaz" deseni iki es zamanli istekte
    // ikisine de izin verirdi; bu tek ifade DB tarafinda
    // kilitlenerek calisir.
    const updated = await tx.productVariant.updateMany({
      where: {
        id: item.variantId,
        stock: { gte: item.quantity },
        deletedAt: null,
        isActive: true,
      },
      data: { stock: { decrement: item.quantity } },
    });

    if (updated.count === 0) {
      // Stok yetersiz veya urun yayindan kalkmis.
      // Cagiran taraf transaction'i geri alir; onceki
      // kalemlerin dusurdugu stok da otomatik geri doner.
      const variant = await tx.productVariant.findUnique({
        where: { id: item.variantId },
        select: { stock: true, product: { select: { name: true } } },
      });

      return {
        ok: false,
        failedVariantId: item.variantId,
        message: variant
          ? `"${variant.product.name}" icin yeterli stok yok (kalan: ${variant.stock}).`
          : "Urun artik satista degil.",
        productName: variant?.product.name,
        remaining: variant?.stock,
      };
    }

    const reservation = await tx.stockReservation.create({
      data: {
        variantId: item.variantId,
        orderId,
        quantity: item.quantity,
        expiresAt,
      },
      select: { id: true },
    });

    reservationIds.push(reservation.id);
  }

  return { ok: true, reservationIds };
}

/**
 * Rezervasyonu serbest birakir ve stogu geri verir.
 *
 * Cagrildigi yerler:
 *   - Odeme basarisiz / 3DS iptal  → odenmemis rezervasyon
 *   - Siparis IPTAL (CANCELLED)    → odenmemis VEYA odenmis
 *   - Siparis IADE (REFUNDED)      → odenmis (committed) rezervasyon
 *
 * committedAt dolu olsa bile stok geri verilir: "releasedAt IS
 * NULL" kosulu committed rezervasyonlari da kapsar (commit
 * releasedAt'e dokunmaz). Boylece odenmis bir siparis iptal/iade
 * edilince urunler tekrar satisa acilir.
 *
 * releasedAt kontrolu CIFT SERBEST BIRAKMAYI onler: ayni
 * rezervasyon iki kez islenirse stok iki kat artar ve
 * olmayan urun satilir.
 */
export async function releaseReservation(
  tx: Prisma.TransactionClient,
  orderId: string,
): Promise<number> {
  const reservations = await tx.stockReservation.findMany({
    where: { orderId, releasedAt: null },
    select: { id: true, variantId: true, quantity: true },
  });

  if (reservations.length === 0) return 0;

  for (const r of reservations) {
    // Once isaretle, sonra stogu iade et. Sira onemli:
    // isaretleme basarisiz olursa stok da artmamis olur.
    const marked = await tx.stockReservation.updateMany({
      where: { id: r.id, releasedAt: null },
      data: { releasedAt: new Date() },
    });

    // Baskasi bizden once serbest birakmissa atla.
    if (marked.count === 0) continue;

    await tx.productVariant.updateMany({
      where: { id: r.variantId },
      data: { stock: { increment: r.quantity } },
    });
  }

  return reservations.length;
}

export type StockShortage = {
  variantId: string;
  productName: string;
  available: number;
  needed: number;
};

export type CommitReservationResult =
  | { ok: true }
  | { ok: false; shortages: StockShortage[] };

/**
 * Odeme onaylandi — rezervasyon KALICI bir satisa donusur.
 *
 * IKI DURUM:
 *
 *  1. Rezervasyon hala aktif (normal hal): stok zaten dusuruldu.
 *     Yalnizca committedAt isaretlenir. releasedAt'e DOKUNULMAZ —
 *     stok bu satis icin tutuluyor; siparis sonradan iptal/iade
 *     edilirse releaseReservation stogu geri verir.
 *
 *  2. Rezervasyon suresi bu arada dolmus ve stok envantere
 *     GERI VERILMIS (releaseExpiredReservations). Odeme artik
 *     onaylandigi icin stogu YENIDEN dusuruyoruz. Yetmiyorsa
 *     (arada baskasi almis) eksik listesi doner — cagiran taraf
 *     siparisi isaretler; para cekildi, urun yok.
 *
 *  Bu fonksiyon siparis basina YALNIZCA BIR KEZ, odeme
 *  onaylandigi anda cagrilir (callback / webhook / havale
 *  mutabakati). committedAt filtresi ikinci cagriyi etkisiz kilar.
 */
export async function commitReservation(
  tx: Prisma.TransactionClient,
  orderId: string,
): Promise<CommitReservationResult> {
  const now = new Date();

  // 1. ONCE KILITLE. committedAt: null olan tum rezervasyonlari
  //    tek updateMany ile isaretle — bu, satirlari transaction
  //    sonuna kadar KILITLER ve eszamanli releaseExpiredReservations'i
  //    bloklar. count === 0 ise ikinci cagri (idempotent) — cik.
  const claim = await tx.stockReservation.updateMany({
    where: { orderId, committedAt: null },
    data: { committedAt: now },
  });

  if (claim.count === 0) return { ok: true };

  // 2. Kilitler alindi — artik releasedAt son gercek durumu
  //    gosterir (sure-dolma isi ya tamamlandi ya blokta).
  const rows = await tx.stockReservation.findMany({
    where: { orderId, committedAt: now },
    select: { id: true, variantId: true, quantity: true, releasedAt: true },
  });

  // --- Durum 1: hala aktif rezervasyonlar (stok zaten dusuk) ---
  const activeIds = rows.filter((r) => r.releasedAt === null).map((r) => r.id);
  if (activeIds.length > 0) {
    await tx.stockReservation.updateMany({
      where: { id: { in: activeIds } },
      data: { expiresAt: now },
    });
  }

  // --- Durum 2: suresi dolup serbest birakilmis rezervasyonlar ---
  const released = rows.filter((r) => r.releasedAt !== null);
  if (released.length === 0) return { ok: true };

  const neededByVariant = new Map<string, number>();
  for (const r of released) {
    neededByVariant.set(
      r.variantId,
      (neededByVariant.get(r.variantId) ?? 0) + r.quantity,
    );
  }

  const shortages: StockShortage[] = [];
  const shortVariants = new Set<string>();

  // variantId'ye gore sirali — reserveStock ile ayni sira, deadlock onleme.
  for (const variantId of [...neededByVariant.keys()].sort()) {
    const needed = neededByVariant.get(variantId)!;

    const updated = await tx.productVariant.updateMany({
      where: { id: variantId, stock: { gte: needed } },
      data: { stock: { decrement: needed } },
    });

    if (updated.count === 0) {
      shortVariants.add(variantId);
      const v = await tx.productVariant.findUnique({
        where: { id: variantId },
        select: { stock: true, product: { select: { name: true } } },
      });
      shortages.push({
        variantId,
        productName: v?.product.name ?? "Bilinmeyen urun",
        available: v?.stock ?? 0,
        needed,
      });
    }
  }

  // Stok basariyla yeniden dusuruldu → releasedAt SIFIRLANIR:
  // stok yeniden bu satis icin tutuluyor, siparis iptal/iade
  // edilirse releaseReservation geri verebilsin. (committedAt
  // adim 1'de zaten set edildi.)
  const okIds = released
    .filter((r) => !shortVariants.has(r.variantId))
    .map((r) => r.id);
  if (okIds.length > 0) {
    await tx.stockReservation.updateMany({
      where: { id: { in: okIds } },
      data: { releasedAt: null, expiresAt: now },
    });
  }

  // Stok yetersiz → releasedAt'e DOKUNMA (dusurulmemis stok,
  // iptalde geri verilmemeli). committedAt adim 1'de set edildi.

  return shortages.length > 0 ? { ok: false, shortages } : { ok: true };
}

/**
 * Suresi dolmus rezervasyonlari temizler.
 *
 * ZAMANLANMIS IS olarak calistirilir (ornegin 5 dakikada bir).
 * Odemeye baslayip yarida birakan kullanicilarin bloke ettigi
 * stok geri alinir.
 *
 * Bu is CALISMAZSA stok yavas yavas tukenir ve satis durur.
 * Izlenmesi gereken kritik bir gorevdir.
 */
export async function releaseExpiredReservations(): Promise<{
  released: number;
  orders: string[];
}> {
  const expired = await prisma.stockReservation.findMany({
    // committedAt: null → odenmis (kalici) rezervasyonlar
    // ASLA sure-dolmadan serbest birakilmaz.
    where: {
      releasedAt: null,
      committedAt: null,
      expiresAt: { lt: new Date() },
    },
    select: { id: true, variantId: true, quantity: true, orderId: true },
    take: 500, // tek seferde islenecek ust sinir
  });

  if (expired.length === 0) return { released: 0, orders: [] };

  const affectedOrders = new Set<string>();

  for (const r of expired) {
    await prisma.$transaction(async (tx) => {
      // committedAt: null → findMany ile bu transaction arasinda
      // odeme onaylandiysa (commitReservation) stok GERI VERILMEZ.
      const marked = await tx.stockReservation.updateMany({
        where: { id: r.id, releasedAt: null, committedAt: null },
        data: { releasedAt: new Date() },
      });

      if (marked.count === 0) return;

      await tx.productVariant.updateMany({
        where: { id: r.variantId },
        data: { stock: { increment: r.quantity } },
      });
    });

    if (r.orderId) affectedOrders.add(r.orderId);
  }

  return { released: expired.length, orders: [...affectedOrders] };
}

/**
 * Bir varyantin aktif rezervasyon miktarini doner.
 *
 * Yonetici ekraninda "su an kac adet odeme surecinde"
 * bilgisini gostermek icin. Stok hesabinda KULLANILMAZ —
 * stok zaten dusurulmus durumdadir.
 */
export async function getActiveReservedQuantity(
  variantId: string,
): Promise<number> {
  const result = await prisma.stockReservation.aggregate({
    where: {
      variantId,
      releasedAt: null,
      expiresAt: { gt: new Date() },
    },
    _sum: { quantity: true },
  });

  return result._sum.quantity ?? 0;
}