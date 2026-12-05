import { prisma, Prisma } from "@telif-eticaret/db";
import {
  applyShippingRule,
  getShippingRule,
  getUserShippingCountry,
} from "../shipping/rates";
import {
  DEFAULT_CORE_LOCALE,
  isCoreLocale,
  pickLocalizedRequired,
  localizeVariantName,
  type CoreLocale,
} from "../i18n/localize";

// ============================================================
//  SEPET — MADDE 1.1 / MADDE 6.2
//
//  TEMEL KURAL: Sepette FIYAT SAKLANMAZ.
//  CartItem yalnizca variantId ve quantity tutar; fiyat her
//  okumada veritabanindan taze cekilir.
//
//  Neden: sepette saklanan fiyat, urun fiyati degistiginde
//  eskir. Daha kotusu, saklanan bir alan bir gun client'tan
//  guncellenebilir hale gelirse fiyat manipulasyonu kapisi
//  acilir. Saklamayarak bu riski tamamen ortadan kaldiriyoruz.
//
//  Fiyat yalnizca SIPARIS ANINDA dondurulur (OrderItem
//  snapshot'i, MADDE 4.2).
// ============================================================

// MADDE 16.2 — Kaynak tuketimi sinirlari.
export const MAX_CART_ITEMS = 50; // farkli varyant sayisi
export const MAX_QUANTITY_PER_ITEM = 20;

export type CartLine = {
  itemId: string;
  variantId: string;
  productSlug: string;
  productName: string;
  variantName: string;
  imageUrl: string | null;
  unitPrice: string;
  quantity: number;
  lineTotal: string;
  /** Stok yetersizse veya urun kaldirildiysa dolu gelir. */
  problem: "OUT_OF_STOCK" | "INSUFFICIENT_STOCK" | "UNAVAILABLE" | null;
  availableStock: number;
};

export type CartSummary = {
  lines: CartLine[];
  itemCount: number;
  subtotal: string;
  shippingFee: string;
  /** Esik uygulanmadan onceki ucret — kupon sonrasi yeniden hesap icin. */
  baseShippingFee: string;
  /** Ucretin hesaplandigi ulke (ISO2). */
  shippingCountry: string;
  freeShippingThreshold: string | null;
  amountToFreeShipping: string | null;
  grandTotal: string;
  /** Odemeye gecilebilir mi? Sorunlu satir varsa false. */
  canCheckout: boolean;
};

// ============================================================
//  SEPETI OKU
// ============================================================

/**
 * Kullanicinin sepetini tum tutarlariyla dondurur.
 *
 * MADDE 1.3 (IDOR): sorgu userId ile filtrelenir. Baskasinin
 * sepet kimligini bilmek hicbir ise yaramaz — sepete yalnizca
 * sahibi uzerinden erisilir.
 */
export async function getCart(
  userId: string,
  /**
   * Kargo ucretinin hesaplanacagi ulke. Verilmezse kullanicinin
   * varsayilan adresinin ulkesi (yoksa TR). Kargo ulkeye gore
   * degisir — bkz. shipping/rates.ts.
   */
  country?: string,
  /** Urun/varyant adlarinin dili. Bilinmeyen deger Turkceye duser. */
  locale: string = DEFAULT_CORE_LOCALE,
): Promise<CartSummary> {
  const lang: CoreLocale = isCoreLocale(locale) ? locale : DEFAULT_CORE_LOCALE;
  const cart = await prisma.cart.findUnique({
    where: { userId },
    select: {
      items: {
        select: {
          id: true,
          quantity: true,
          variant: {
            select: {
              id: true,
              name: true,
              nameEn: true,
              nameRu: true,
              nameAr: true,
              price: true,
              stock: true,
              isActive: true,
              deletedAt: true,
              product: {
                select: {
                  slug: true,
                  name: true,
                  nameEn: true,
                  nameRu: true,
                  nameAr: true,
                  isActive: true,
                  deletedAt: true,
                  images: {
                    select: { url: true },
                    orderBy: { sortOrder: "asc" },
                    take: 1,
                  },
                },
              },
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  const shippingCountry = country ?? (await getUserShippingCountry(userId));
  const settings = await getShippingRule(shippingCountry);

  if (!cart || cart.items.length === 0) {
    return {
      lines: [],
      itemCount: 0,
      subtotal: "0.00",
      shippingFee: "0.00",
      baseShippingFee: settings.fee.toFixed(2),
      shippingCountry,
      freeShippingThreshold: settings.threshold?.toString() ?? null,
      amountToFreeShipping: null,
      grandTotal: "0.00",
      canCheckout: false,
    };
  }

  let subtotal = new Prisma.Decimal(0);
  let hasProblem = false;

  const lines: CartLine[] = cart.items.map((item) => {
    const v = item.variant;

    // Urun veya varyant yayindan kalkmis olabilir.
    const unavailable =
      v.deletedAt !== null ||
      !v.isActive ||
      v.product.deletedAt !== null ||
      !v.product.isActive;

    let problem: CartLine["problem"] = null;

    if (unavailable) problem = "UNAVAILABLE";
    else if (v.stock === 0) problem = "OUT_OF_STOCK";
    else if (v.stock < item.quantity) problem = "INSUFFICIENT_STOCK";

    if (problem) hasProblem = true;

    // Fiyat DB'den taze okunuyor.
    const lineTotal = v.price.mul(item.quantity);

    // Sorunsuz satirlar ara toplama girer. Sorunlu satir
    // tutara dahil edilmez; kullanici duzeltmeden odemeye
    // gecemez zaten.
    if (!problem) subtotal = subtotal.add(lineTotal);

    return {
      itemId: item.id,
      variantId: v.id,
      productSlug: v.product.slug,
      productName: pickLocalizedRequired(v.product, "name", lang),
      variantName: localizeVariantName(v, lang),
      imageUrl: v.product.images[0]?.url ?? null,
      unitPrice: v.price.toString(),
      quantity: item.quantity,
      lineTotal: lineTotal.toString(),
      problem,
      // Kesin stok yerine "en fazla kac alabilirsin" bilgisi.
      availableStock: unavailable ? 0 : Math.min(v.stock, MAX_QUANTITY_PER_ITEM),
    };
  });

  // Kargo hesabi SUNUCUDA yapilir (MADDE 6.2).
  const { fee: shippingFee, amountToFree } = applyShippingRule(settings, subtotal);

  return {
    lines,
    itemCount: lines.reduce((sum, l) => sum + l.quantity, 0),
    subtotal: subtotal.toFixed(2),
    shippingFee: shippingFee.toFixed(2),
    baseShippingFee: settings.fee.toFixed(2),
    shippingCountry,
    freeShippingThreshold: settings.threshold?.toString() ?? null,
    amountToFreeShipping: amountToFree?.toFixed(2) ?? null,
    grandTotal: subtotal.add(shippingFee).toFixed(2),
    canCheckout: !hasProblem && lines.length > 0 && !subtotal.isZero(),
  };
}

/** Basliktaki sepet rozeti icin hafif sorgu. */
export async function getCartItemCount(userId: string): Promise<number> {
  const result = await prisma.cartItem.aggregate({
    where: { cart: { userId } },
    _sum: { quantity: true },
  });
  return result._sum.quantity ?? 0;
}

/**
 * Sepeti odeme oncesi dogrular.
 *
 * getCart ile ayni kontrolleri yapar, ama yalnizca sonucu
 * doner. Checkout akisinda cagirilir: kullanici sepeti
 * actiktan sonra stok tukenmis olabilir.
 */
export async function validateCartForCheckout(userId: string): Promise<{
  ok: boolean;
  reason?: string;
}> {
  const cart = await getCart(userId);

  if (cart.lines.length === 0) {
    return { ok: false, reason: "Sepetiniz bos." };
  }

  const problemLine = cart.lines.find((l) => l.problem !== null);

  if (problemLine) {
    const reasons: Record<string, string> = {
      UNAVAILABLE: `"${problemLine.productName}" artik satista degil.`,
      OUT_OF_STOCK: `"${problemLine.productName}" stokta kalmadi.`,
      INSUFFICIENT_STOCK: `"${problemLine.productName}" icin yeterli stok yok.`,
    };
    return { ok: false, reason: reasons[problemLine.problem!] };
  }

  return { ok: true };
}