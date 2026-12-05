import { prisma, Prisma } from "@telif-eticaret/db";

// ============================================================
//  KUPON — MADDE 6.2 / MADDE 15.4
//
//  TEMEL KURAL: Indirim tutari HER ZAMAN sunucuda hesaplanir.
//  Client'tan gelen "discount" degeri hicbir kosulda kabul
//  edilmez. Client yalnizca KOD gonderir; gerisi burada olur.
//
//  Bu, e-ticaretteki en sik istismar edilen aciklardan biridir:
//  indirim tutari form alanindan gelirse kullanici onu
//  degistirip urunu bedava alabilir.
// ============================================================

export type CouponError =
  | "NOT_FOUND"
  | "INACTIVE"
  | "NOT_STARTED"
  | "EXPIRED"
  | "USAGE_LIMIT_REACHED"
  | "USER_LIMIT_REACHED"
  | "MIN_ORDER_NOT_MET";

export type CouponValidation =
  | {
      valid: true;
      couponId: string;
      code: string;
      discount: Prisma.Decimal;
    }
  | {
      valid: false;
      error: CouponError;
      message: string;
      /** Alt sinir karsilanmadiysa gereken en dusuk tutar. */
      minOrderAmount?: string;
      /** Alt sinir karsilanmadiysa eksik tutar. */
      missingAmount?: string;
    };

/**
 * Kullaniciya gosterilecek mesajlar.
 *
 * "NOT_FOUND" ile "EXPIRED" AYNI mesaji doner.
 * MADDE 15.4 — Aksi halde saldirgan gecerli kod tahmininde
 * "bu kod var ama suresi dolmus" geri bildirimini alir ve
 * kod uzayini daraltir.
 */
const MESSAGES: Record<CouponError, string> = {
  NOT_FOUND: "Kupon kodu gecersiz.",
  INACTIVE: "Kupon kodu gecersiz.",
  NOT_STARTED: "Kupon kodu gecersiz.",
  EXPIRED: "Kupon kodu gecersiz.",
  USAGE_LIMIT_REACHED: "Bu kuponun kullanim hakki dolmus.",
  USER_LIMIT_REACHED: "Bu kuponu daha once kullandiniz.",
  MIN_ORDER_NOT_MET: "Sepet tutari bu kupon icin yeterli degil.",
};

/**
 * Kupon kodunu normalize eder.
 * Kullanici kucuk harf veya bosluklu yazabilir.
 */
export function normalizeCouponCode(input: string): string {
  return input.trim().toUpperCase().replace(/\s+/g, "").slice(0, 50);
}

/**
 * Kuponu dogrular ve indirim tutarini hesaplar.
 *
 * subtotal: sepetin ara toplami (kargo HARIC).
 * Kargo uzerinden indirim verilmez — aksi halde yuksek
 * kargolu siparislerde indirim beklenenden buyuk olur.
 */
export async function validateCoupon(
  rawCode: string,
  userId: string,
  subtotal: Prisma.Decimal,
): Promise<CouponValidation> {
  const code = normalizeCouponCode(rawCode);

  if (!code) {
    return { valid: false, error: "NOT_FOUND", message: MESSAGES.NOT_FOUND };
  }

  const coupon = await prisma.coupon.findUnique({
    where: { code },
    select: {
      id: true,
      code: true,
      discountType: true,
      discountValue: true,
      minOrderAmount: true,
      maxDiscount: true,
      usageLimit: true,
      usageCount: true,
      perUserLimit: true,
      startsAt: true,
      expiresAt: true,
      isActive: true,
      deletedAt: true,
    },
  });

  if (!coupon || coupon.deletedAt) {
    return { valid: false, error: "NOT_FOUND", message: MESSAGES.NOT_FOUND };
  }

  if (!coupon.isActive) {
    return { valid: false, error: "INACTIVE", message: MESSAGES.INACTIVE };
  }

  const now = new Date();

  if (coupon.startsAt && coupon.startsAt > now) {
    return { valid: false, error: "NOT_STARTED", message: MESSAGES.NOT_STARTED };
  }

  if (coupon.expiresAt && coupon.expiresAt < now) {
    return { valid: false, error: "EXPIRED", message: MESSAGES.EXPIRED };
  }

  // Toplam kullanim siniri.
  // NOT: Buradaki kontrol bilgilendirme amaclidir. Gercek
  // koruma siparis aninda ATOMIK olarak yapilir (redeemCoupon).
  // Iki kullanici ayni anda son hakki kullanmaya calisirsa
  // yalnizca biri basarili olur.
  if (coupon.usageLimit !== null && coupon.usageCount >= coupon.usageLimit) {
    return {
      valid: false,
      error: "USAGE_LIMIT_REACHED",
      message: MESSAGES.USAGE_LIMIT_REACHED,
    };
  }

  // Kullanici basina sinir.
  const userUsage = await prisma.couponUsage.count({
    where: { couponId: coupon.id, userId },
  });

  if (userUsage >= coupon.perUserLimit) {
    return {
      valid: false,
      error: "USER_LIMIT_REACHED",
      message: MESSAGES.USER_LIMIT_REACHED,
    };
  }

  // Alt sinir.
  if (coupon.minOrderAmount && subtotal.lessThan(coupon.minOrderAmount)) {
    return {
      valid: false,
      error: "MIN_ORDER_NOT_MET",
      message: `Bu kupon en az ${coupon.minOrderAmount.toFixed(2)} TL'lik sepetlerde gecerli.`,
      minOrderAmount: coupon.minOrderAmount.toFixed(2),
      missingAmount: coupon.minOrderAmount.sub(subtotal).toFixed(2),
    };
  }

  const discount = calculateDiscount(
    coupon.discountType,
    coupon.discountValue,
    coupon.maxDiscount,
    subtotal,
  );

  return { valid: true, couponId: coupon.id, code: coupon.code, discount };
}

/**
 * Indirim tutarini hesaplar.
 *
 * Iki guvenlik siniri var:
 *   1. maxDiscount — yuzde indirimlerde ust tavan.
 *      %50 indirim, 100.000 TL'lik sepette 50.000 TL eder;
 *      tavan olmadan kampanya kontrolden cikar.
 *   2. subtotal — indirim ara toplami ASLA gecemez.
 *      Gecerse toplam negatife duser ve odeme saglayicisi
 *      ya hata verir ya da (kotu senaryoda) iade uretir.
 */
function calculateDiscount(
  type: "PERCENTAGE" | "FIXED_AMOUNT",
  value: Prisma.Decimal,
  maxDiscount: Prisma.Decimal | null,
  subtotal: Prisma.Decimal,
): Prisma.Decimal {
  let discount: Prisma.Decimal;

  if (type === "PERCENTAGE") {
    discount = subtotal.mul(value).div(100);
    if (maxDiscount && discount.greaterThan(maxDiscount)) {
      discount = maxDiscount;
    }
  } else {
    discount = value;
  }

  if (discount.greaterThan(subtotal)) discount = subtotal;
  if (discount.isNegative()) discount = new Prisma.Decimal(0);

  // Kurus hassasiyeti: 2 basamaga yuvarla.
  // ROUND_DOWN — musteri lehine degil, isletme lehine
  // yuvarlama yapmiyoruz; asagi yuvarlama indirimi
  // kurus bazinda kucultur ve toplam asla negatife dusmez.
  return discount.toDecimalPlaces(2, Prisma.Decimal.ROUND_DOWN);
}

// ============================================================
//  KUPONU HARCA — SIPARIS ANINDA
// ============================================================

/**
 * Kuponu atomik olarak harcar.
 *
 * MADDE 6.2 — YARIS KOSULU KORUMASI.
 * Iki kullanici son kullanim hakkini ayni anda kullanmaya
 * calisirsa, "oku sonra yaz" deseni her ikisine de izin verir.
 *
 * updateMany + kosullu where bunu DB seviyesinde cozer:
 * guncelleme yalnizca usageCount hala limitin altindaysa
 * gerceklesir. count === 0 ise baskasi once davranmistir.
 *
 * CouponUsage uzerindeki @@unique([couponId, userId, orderId])
 * kisiti da ikinci bir guvence saglar.
 *
 * ONEMLI: Bu fonksiyon siparis olusturma TRANSACTION'i
 * ICINDE cagrilmalidir. Odeme basarisiz olursa transaction
 * geri alinir ve kupon harcanmamis olur.
 */
export async function redeemCoupon(
  tx: Prisma.TransactionClient,
  couponId: string,
  userId: string,
  orderId: string,
): Promise<boolean> {
  const coupon = await tx.coupon.findUnique({
    where: { id: couponId },
    select: { usageLimit: true, perUserLimit: true },
  });

  if (!coupon) return false;

  // Kosullu atomik artirma.
  const result = await tx.coupon.updateMany({
    where: {
      id: couponId,
      isActive: true,
      deletedAt: null,
      // Limit tanimliysa hala altinda olmali.
      ...(coupon.usageLimit !== null
        ? { usageCount: { lt: coupon.usageLimit } }
        : {}),
    },
    data: { usageCount: { increment: 1 } },
  });

  if (result.count === 0) return false;

  // Kullanici basina sinir: benzersizlik kisiti sayesinde
  // ayni kullanici ayni siparisle iki kez kaydedemez.
  const userUsage = await tx.couponUsage.count({
    where: { couponId, userId },
  });

  if (userUsage >= coupon.perUserLimit) {
    // Sayaci geri al — bu kullanici hakkini zaten tuketmis.
    await tx.coupon.update({
      where: { id: couponId },
      data: { usageCount: { decrement: 1 } },
    });
    return false;
  }

  await tx.couponUsage.create({
    data: { couponId, userId, orderId },
  });

  return true;
}

/**
 * Iptal veya iade sonrasi kupon hakkini geri verir.
 *
 * Musteri siparisi iptal ederse kuponunu kaybetmemeli.
 */
export async function releaseCoupon(
  tx: Prisma.TransactionClient,
  couponId: string,
  orderId: string,
): Promise<void> {
  const usage = await tx.couponUsage.findFirst({
    where: { couponId, orderId },
    select: { id: true },
  });

  if (!usage) return;

  await tx.couponUsage.delete({ where: { id: usage.id } });

  // Sayac sifirin altina dusmesin.
  await tx.coupon.updateMany({
    where: { id: couponId, usageCount: { gt: 0 } },
    data: { usageCount: { decrement: 1 } },
  });
}