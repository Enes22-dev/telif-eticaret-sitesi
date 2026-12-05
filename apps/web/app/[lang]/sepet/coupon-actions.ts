"use server";

import { prisma, Prisma } from "@telif-eticaret/db";
import { revalidatePath } from "next/cache";
import {
  requireSession,
  getCart,
  validateCoupon,
  normalizeCouponCode,
  getClientIp,
  getUserAgent,
  checkRateLimit,
  clearRateLimit,
  logSecurityEvent,
} from "@telif-eticaret/core";
import { getDictionary, getI18n } from "@/i18n/server";
import type { Dictionary } from "@/i18n/dictionaries/tr";
import { isSupportedCountry } from "@/lib/country-codes";

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  applyCouponAction(_, fd)   name="code"
//  removeCouponAction()       parametresiz
//  getCartWithDiscount()      okuma — indirimli tutarlarla
//
//  NOT: Client'tan indirim TUTARI gonderilmez, yalnizca KOD.
//  Tutar her zaman sunucuda hesaplanir.
// ============================================================

export type CouponState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "success"; message: string };

/**
 * Kupon hatasini musterinin dilinde yazar. Core Turkce mesaj
 * da donuyor ama yalnizca kodu esas aliyoruz; NOT_FOUND ile
 * EXPIRED vb. AYNI metne duser (MADDE 15.4 — kod uzayini
 * daraltacak ipucu verilmez).
 */
function couponMessage(
  t: Dictionary,
  result: { error: string; minOrderAmount?: string },
): string {
  switch (result.error) {
    case "USAGE_LIMIT_REACHED":
      return t.couponMsg.usageLimit;
    case "USER_LIMIT_REACHED":
      return t.couponMsg.alreadyUsed;
    case "MIN_ORDER_NOT_MET":
      return result.minOrderAmount
        ? t.couponMsg.minOrder(result.minOrderAmount)
        : t.couponMsg.minOrderGeneric;
    default:
      return t.couponMsg.invalid;
  }
}

// ============================================================
//  UYGULA
// ============================================================

export async function applyCouponAction(
  _prev: CouponState,
  formData: FormData,
): Promise<CouponState> {
  const { t } = await getI18n();
  const session = await requireSession();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // MADDE 15.4 — Kupon kodu kaba kuvvetine karsi.
  // Sinirsiz deneme, saldirganin gecerli kodlari kesfetmesine
  // olanak tanir. Anahtar hem kullanici hem IP iceriyor:
  // tek hesapla ve tek IP'yle yapilan denemeler ayri sayilir.
  const rl = await checkRateLimit("coupon", `${session.user.id}:${ip}`);

  if (!rl.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      userId: session.user.id,
      ipAddress: ip,
      userAgent,
      detail: "coupon-apply",
    });
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const code = normalizeCouponCode(String(formData.get("code") ?? ""));

  if (!code) {
    return { status: "error", message: t.couponMsg.enterCode };
  }

  try {
    const cart = await getCart(session.user.id);

    if (cart.lines.length === 0) {
      return { status: "error", message: t.couponMsg.cartEmpty };
    }

    // Ara toplam SUNUCUDAN gelir; client'in gonderdigi
    // hicbir tutar kullanilmaz.
    const subtotal = new Prisma.Decimal(cart.subtotal);

    const result = await validateCoupon(code, session.user.id, subtotal);

    if (!result.valid) {
      // Gecersiz deneme guvenlik loguna yazilir. Tek tek
      // bakildiginda masum gorunur, ama toplu deneme
      // desenini tespit etmeyi saglar.
      await logSecurityEvent({
        type: "COUPON_INVALID_ATTEMPT",
        userId: session.user.id,
        ipAddress: ip,
        userAgent,
        // Kodun kendisi loglanir: hangi kod uzayinin
        // tarandigini gormek icin gerekli. Kupon kodu
        // gizli bir kimlik bilgisi degildir.
        detail: `Kod: ${code}, Sebep: ${result.error}`,
      });

      return { status: "error", message: couponMessage(t, result) };
    }

    // Basarili deneme sayaci sifirlar: mesru kullanici
    // birkac yanlis denemeden sonra cezalandirilmasin.
    await clearRateLimit("coupon", `${session.user.id}:${ip}`);

    // Kupon SEPETE baglanir. Indirim tutari SAKLANMAZ —
    // sepet degistikce yeniden hesaplanir. Saklasaydik,
    // kullanici kuponu uygulayip sonra sepetten urun
    // cikararak indirim/tutar oranini bozabilirdi.
    await prisma.cart.update({
      where: { userId: session.user.id },
      data: { couponId: result.couponId },
    });

    revalidatePath("/[lang]/sepet", "page");
    return {
      status: "success",
      message: t.couponMsg.applied(result.discount.toFixed(2)),
    };
  } catch (error) {
    console.error("[apply-coupon] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

// ============================================================
//  KALDIR
// ============================================================

export async function removeCouponAction(): Promise<CouponState> {
  const { t } = await getI18n();
  const session = await requireSession();

  try {
    await prisma.cart.updateMany({
      where: { userId: session.user.id },
      data: { couponId: null },
    });

    revalidatePath("/[lang]/sepet", "page");
    return { status: "success", message: t.couponMsg.removed };
  } catch (error) {
    console.error("[remove-coupon] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

// ============================================================
//  INDIRIMLI SEPET — okuma
// ============================================================

export type CartWithDiscount = Awaited<ReturnType<typeof getCart>> & {
  couponCode: string | null;
  discount: string;
  /** Kupon artik gecersizse sebebi; arayuz uyari gosterir. */
  couponWarning: string | null;
};

/**
 * Sepeti kupon indirimiyle birlikte dondurur.
 *
 * Kupon HER OKUMADA yeniden dogrulanir. Sepet degismis,
 * kuponun suresi dolmus veya kullanim hakki bitmis olabilir.
 * Gecersizse indirim uygulanmaz ve uyari doner.
 */
export async function getCartWithDiscount(
  /**
   * Kargo ucretinin hesaplanacagi ulke (odeme sayfasinda secilen
   * adresinki). Verilmezse varsayilan adresin ulkesi. Bilinmeyen
   * kod yok sayilir; siparis tutari zaten sunucuda adresten
   * yeniden hesaplanir.
   */
  country?: string,
): Promise<CartWithDiscount> {
  const session = await requireSession();
  const { locale } = await getI18n();

  const cart = await getCart(
    session.user.id,
    typeof country === "string" && isSupportedCountry(country) ? country : undefined,
    locale,
  );

  const cartRow = await prisma.cart.findUnique({
    where: { userId: session.user.id },
    select: { couponId: true, coupon: { select: { code: true } } },
  });

  const noDiscount = {
    ...cart,
    couponCode: null,
    discount: "0.00",
    couponWarning: null,
  };

  if (!cartRow?.couponId || !cartRow.coupon) return noDiscount;

  const subtotal = new Prisma.Decimal(cart.subtotal);
  const result = await validateCoupon(
    cartRow.coupon.code,
    session.user.id,
    subtotal,
  );

  if (!result.valid) {
    // Kupon gecersizlestiyse sepetten SOKULMEZ; kullaniciya
    // sebebi gosterilir. Ornegin alt sinir karsilanmiyorsa
    // urun ekleyerek tekrar gecerli hale getirebilir.
    return {
      ...noDiscount,
      couponCode: cartRow.coupon.code,
      couponWarning: couponMessage(await getDictionary(), result),
    };
  }

  const discounted = subtotal.sub(result.discount);

  // Kargo, INDIRIMLI tutar uzerinden degerlendirilir.
  // Aksi halde kullanici kuponla esigin altina duser ama
  // yine de ucretsiz kargo alir.
  const threshold = cart.freeShippingThreshold
    ? new Prisma.Decimal(cart.freeShippingThreshold)
    : null;

  const freeShipping =
    threshold !== null && discounted.greaterThanOrEqualTo(threshold);

  // Esik oncesi TEMEL ucret: sepet esigi gectigi icin 0 gelmis
  // olabilir, kupon sonrasi esigin altina dusulduyse ucret geri gelir.
  const shippingFee = freeShipping || discounted.isZero()
    ? new Prisma.Decimal(0)
    : new Prisma.Decimal(cart.baseShippingFee);

  return {
    ...cart,
    couponCode: result.code,
    discount: result.discount.toFixed(2),
    shippingFee: shippingFee.toFixed(2),
    amountToFreeShipping:
      threshold !== null && !freeShipping
        ? threshold.sub(discounted).toFixed(2)
        : null,
    grandTotal: discounted.add(shippingFee).toFixed(2),
    couponWarning: null,
  };
}