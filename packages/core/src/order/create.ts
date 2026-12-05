import { prisma, Prisma } from "@telif-eticaret/db";
import { randomBytes } from "node:crypto";
import { validateCoupon, redeemCoupon } from "../coupon/validate";
import { encrypt } from "../auth/crypto";
import { applyShippingRule, getShippingRule } from "../shipping/rates";
import { toEmailLocale } from "../email/i18n";
import { pickLocalizedRequired } from "../i18n/localize";
import {
  reserveStock,
  RESERVATION_TTL_MS,
  BANK_TRANSFER_RESERVATION_TTL_MS,
} from "./reservation";

// ============================================================
//  SIPARIS OLUSTURMA — MADDE 4.2
//
//  Bu modulun tamami TEK BIR TRANSACTION icinde calisir.
//  Herhangi bir adim basarisiz olursa hicbiri uygulanmaz:
//  yarim siparis, dusmus ama iade edilmemis stok veya
//  harcanmis ama kullanilmamis kupon olusmaz.
// ============================================================

/**
 * Tahmin edilemez siparis numarasi uretir.
 *
 * MADDE 4.2 — Sirali numara (1, 2, 3...) kullanilmaz.
 * Sirali numarayla saldirgan komsu numaralari deneyerek
 * baskalarinin siparislerini sorgulayabilir; uyeliksiz
 * siparis takibi bu yuzden ozellikle risklidir.
 *
 * Karisabilecek karakterler cikarildi (0/O, 1/I).
 * Musteri telefonda okurken hata yapmasin.
 */
const ORDER_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function generateOrderNumber(): string {
  const bytes = randomBytes(10);
  let code = "";
  for (let i = 0; i < 10; i++) {
    code += ORDER_ALPHABET[bytes[i] % ORDER_ALPHABET.length];
  }
  // QX-XXXXX-XXXXX
  return `QX-${code.slice(0, 5)}-${code.slice(5)}`;
}

export type CheckoutInput = {
  userId: string;
  addressId: string;
  paymentMethod: "CARD" | "BANK_TRANSFER";
  /** MADDE 4.2 — cift tiklama ve ag kopmasi koruması. */
  idempotencyKey: string;
  invoice: {
    type: "INDIVIDUAL" | "CORPORATE";
    title?: string | null;
    tcKimlik?: string | null;
    taxNumber?: string | null;
    taxOffice?: string | null;
  };
  notes?: string | null;
  /** Siparisin verildigi site dili — durum e-postalari bu dilde gider. */
  locale?: string;
};

export type CheckoutResult =
  | {
      ok: true;
      orderId: string;
      orderNumber: string;
      grandTotal: string;
      /** Ayni anahtarla daha once olusturulmus siparis mi? */
      duplicate: boolean;
    }
  | {
      ok: false;
      /** Turkce, geriye donuk uyumluluk icin. Arayuz `code`u esas alir. */
      message: string;
      code: CreateOrderErrorCode;
      /** PRODUCT_UNAVAILABLE / INSUFFICIENT_STOCK icin urun adi. */
      productName?: string;
      /** INSUFFICIENT_STOCK icin kalan adet. */
      remaining?: number;
    };

export type CreateOrderErrorCode =
  | "ADDRESS_NOT_FOUND"
  | "CART_EMPTY"
  | "PRODUCT_UNAVAILABLE"
  | "INSUFFICIENT_STOCK"
  | "INVALID_TOTAL"
  | "COUPON_EXHAUSTED"
  | "UNKNOWN";

/**
 * Siparisi olusturur ve stogu rezerve eder.
 *
 * Bu asamada ODEME ALINMAZ. Siparis PENDING_PAYMENT
 * durumunda olusur; odeme onaylanana kadar hicbir sey
 * kesinlesmez (MADDE 4.2 — webhook dogrulamasi).
 */
export async function createOrder(
  input: CheckoutInput,
): Promise<CheckoutResult> {
  // --- IDEMPOTENCY ---
  // Ayni anahtarla daha once siparis olusturulduysa yenisini
  // yaratmadan mevcut olani doneriz. Kullanici "Ode" butonuna
  // iki kez basarsa veya ag koparsa cift siparis ve cift
  // cekim olusmaz.
  const existing = await prisma.payment.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
    select: {
      order: {
        select: { id: true, orderNumber: true, grandTotal: true },
      },
    },
  });

  if (existing?.order) {
    return {
      ok: true,
      orderId: existing.order.id,
      orderNumber: existing.order.orderNumber,
      grandTotal: existing.order.grandTotal.toFixed(2),
      duplicate: true,
    };
  }

  try {
    return await prisma.$transaction(
      async (tx) => {
        // --- 1. ADRES ---
        // MADDE 1.3 (IDOR): adres BU KULLANICIYA ait olmali.
        // Sorguya userId filtresi konmazsa baskasinin adresine
        // siparis gonderilebilirdi.
        const address = await tx.address.findFirst({
          where: {
            id: input.addressId,
            userId: input.userId,
            deletedAt: null,
          },
        });

        if (!address) {
          return { ok: false as const, message: "Adres bulunamadi.", code: "ADDRESS_NOT_FOUND" as const };
        }

        // --- 2. SEPET ---
        const cart = await tx.cart.findUnique({
          where: { userId: input.userId },
          select: {
            couponId: true,
            coupon: { select: { code: true } },
            items: {
              select: {
                quantity: true,
                variant: {
                  select: {
                    id: true,
                    sku: true,
                    name: true,
                    price: true,
                    stock: true,
                    isActive: true,
                    deletedAt: true,
                    product: {
                      select: {
                        name: true,
                        nameEn: true,
                        nameRu: true,
                        nameAr: true,
                        isActive: true,
                        deletedAt: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });

        if (!cart || cart.items.length === 0) {
          return { ok: false as const, message: "Sepetiniz bos.", code: "CART_EMPTY" as const };
        }

        // --- 3. TUTAR HESABI ---
        // MADDE 1.1: fiyatlar client'tan DEGIL, bu sorgudan
        // gelen taze DB degerlerinden hesaplanir.
        let subtotal = new Prisma.Decimal(0);

        // Hata mesajlarinda musteriye gosterilecek ad (dilinde).
        const lang = toEmailLocale(input.locale);
        const displayName = new Map(
          cart.items.map((item) => [
            item.variant.id,
            pickLocalizedRequired(item.variant.product, "name", lang),
          ]),
        );

        const lines = cart.items.map((item) => {
          const v = item.variant;

          if (
            v.deletedAt ||
            !v.isActive ||
            v.product.deletedAt ||
            !v.product.isActive
          ) {
            throw new CheckoutError(
              `"${v.product.name}" artik satista degil.`,
              "PRODUCT_UNAVAILABLE",
              { productName: displayName.get(v.id) ?? v.product.name },
            );
          }

          const lineTotal = v.price.mul(item.quantity);
          subtotal = subtotal.add(lineTotal);

          return {
            variantId: v.id,
            // FIYAT SNAPSHOT (MADDE 4.2).
            // Urun adi, varyant adi, SKU ve birim fiyat
            // siparis satirina KOPYALANIR. Urun sonradan
            // silinse veya fiyati degisse bile gecmis
            // siparis oldugu gibi kalir.
            productName: v.product.name,
            variantName: v.name,
            sku: v.sku,
            unitPrice: v.price,
            quantity: item.quantity,
            lineTotal,
          };
        });

        // --- 4. KUPON ---
        let discountTotal = new Prisma.Decimal(0);
        let couponId: string | null = null;
        let couponCode: string | null = null;

        if (cart.couponId && cart.coupon) {
          // Kupon SIPARIS ANINDA yeniden dogrulanir.
          // Sepete eklendiginden beri suresi dolmus,
          // kullanim hakki bitmis veya sepet tutari
          // alt sinirin altina dusmus olabilir.
          const validation = await validateCoupon(
            cart.coupon.code,
            input.userId,
            subtotal,
          );

          if (validation.valid) {
            discountTotal = validation.discount;
            couponId = validation.couponId;
            couponCode = validation.code;
          }
          // Gecersizse SESSIZCE indirimsiz devam edilir.
          // Odeme akisini kesmek, kullaniciyi sepete geri
          // gondermekten daha kotu bir deneyim olurdu;
          // tutar zaten dogru hesaplaniyor.
        }

        // --- 5. KARGO ---
        // Ulkeye gore (yurt disi teslimat acik) — teslimat
        // adresinin ulkesi, ayni islem icinde okunur.
        const shippingRule = await getShippingRule(address.country, tx);

        const afterDiscount = subtotal.sub(discountTotal);

        // Kargo INDIRIMLI tutar uzerinden degerlendirilir.
        const { fee: shippingFee } = applyShippingRule(shippingRule, afterDiscount);

        const grandTotal = afterDiscount.add(shippingFee);

        // Toplam negatif veya sifir olamaz.
        if (grandTotal.lessThanOrEqualTo(0)) {
          throw new CheckoutError("Siparis tutari gecersiz.", "INVALID_TOTAL");
        }

        // --- 6. SIPARIS KAYDI ---
        const order = await tx.order.create({
          data: {
            orderNumber: generateOrderNumber(),
            userId: input.userId,
            status: "PENDING_PAYMENT",
            paymentMethod: input.paymentMethod,
            paymentStatus: "PENDING",

            subtotal,
            discountTotal,
            shippingFee,
            grandTotal,

            couponId,
            couponCode,

            // ADRES SNAPSHOT.
            // Kullanici adresini silse veya degistirse bile
            // siparis nereye gonderildigini korur.
            shipFullName: address.fullName,
            shipPhone: address.phone,
            shipCountry: address.country,
            shipCity: address.city,
            shipDistrict: address.district,
            shipNeighborhood: address.neighborhood,
            shipFullAddress: address.fullAddress,
            shipPostalCode: address.postalCode,

            invoiceType: input.invoice.type,
            invoiceTitle: input.invoice.title ?? null,
            // OWASP A02 — TC kimlik no DB'de DUZ METIN durmuyor.
            // 2FA sirlarinda kullanilan ayni AES-256-GCM katmani
            // (auth/crypto.ts) burada da kullaniliyor. Okurken
            // decrypt() ile geri cevrilir (bkz. apps/web/app/odeme/
            // actions.ts). Ileride e-arsiv entegrasyonu bu alani
            // OKURSA da decrypt() cagirmayi UNUTMAMALI.
            invoiceTcKimlik: input.invoice.tcKimlik
              ? encrypt(input.invoice.tcKimlik)
              : null,
            invoiceTaxNumber: input.invoice.taxNumber ?? null,
            invoiceTaxOffice: input.invoice.taxOffice ?? null,

            notes: input.notes?.slice(0, 500) ?? null,
            locale: toEmailLocale(input.locale),

            items: { create: lines },

            events: {
              create: {
                toStatus: "PENDING_PAYMENT",
                note: "Siparis olusturuldu",
              },
            },
          },
          select: { id: true, orderNumber: true, grandTotal: true },
        });

        // --- 7. STOK REZERVASYONU ---
        // Havale gunler surebilir; kart odemesi saniyeler. Havale
        // rezervasyonu 3 gun tutulur, aksi halde stok her havale
        // siparisinde 15 dk sonra serbest kalir ve asiri satis olur.
        const reservationTtl =
          input.paymentMethod === "BANK_TRANSFER"
            ? BANK_TRANSFER_RESERVATION_TTL_MS
            : RESERVATION_TTL_MS;

        const reservation = await reserveStock(
          tx,
          lines.map((l) => ({
            variantId: l.variantId,
            quantity: l.quantity,
          })),
          order.id,
          reservationTtl,
        );

        if (!reservation.ok) {
          // Transaction geri alinir: siparis kaydi da,
          // onceki kalemlerin dusurdugu stok da silinir.
          throw new CheckoutError(
            reservation.message,
            reservation.productName ? "INSUFFICIENT_STOCK" : "PRODUCT_UNAVAILABLE",
            {
              productName: reservation.productName
                ? (displayName.get(reservation.failedVariantId) ?? reservation.productName)
                : undefined,
              remaining: reservation.remaining,
            },
          );
        }

        // --- 8. KUPONU HARCA ---
        if (couponId) {
          const redeemed = await redeemCoupon(
            tx,
            couponId,
            input.userId,
            order.id,
          );

          if (!redeemed) {
            // Son hakki baskasi kapmis olabilir.
            throw new CheckoutError(
              "Kupon kullanim hakki dolmus. Lutfen sepetinizi kontrol edin.",
              "COUPON_EXHAUSTED",
            );
          }
        }

        // --- 9. ODEME KAYDI ---
        // idempotencyKey uzerindeki unique kisit, ayni anahtarla
        // ikinci bir kaydi DB seviyesinde reddeder.
        await tx.payment.create({
          data: {
            orderId: order.id,
            idempotencyKey: input.idempotencyKey,
            amount: grandTotal,
            status: "PENDING",
            provider: input.paymentMethod === "CARD" ? "iyzico" : "bank",
            threeDSecure: input.paymentMethod === "CARD",
          },
        });

        // --- 10. SEPETI BOSALT ---
        await tx.cartItem.deleteMany({ where: { cart: { userId: input.userId } } });
        await tx.cart.updateMany({
          where: { userId: input.userId },
          data: { couponId: null },
        });

        return {
          ok: true as const,
          orderId: order.id,
          orderNumber: order.orderNumber,
          grandTotal: order.grandTotal.toFixed(2),
          duplicate: false,
        };
      },
      {
        // Uzun surebilen bir islem: stok rezervasyonu urun
        // sayisi kadar tekrarlanir.
        timeout: 15_000,
        maxWait: 5_000,
      },
    );
  } catch (error) {
    if (error instanceof CheckoutError) {
      return {
        ok: false,
        message: error.message,
        code: error.code,
        productName: error.productName,
        remaining: error.remaining,
      };
    }

    // Idempotency yarisi: iki es zamanli istek ayni anahtarla
    // geldiyse biri unique kisita takilir. Mevcut siparisi
    // bulup doneriz.
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      const payment = await prisma.payment.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
        select: {
          order: { select: { id: true, orderNumber: true, grandTotal: true } },
        },
      });

      if (payment?.order) {
        return {
          ok: true,
          orderId: payment.order.id,
          orderNumber: payment.order.orderNumber,
          grandTotal: payment.order.grandTotal.toFixed(2),
          duplicate: true,
        };
      }
    }

    // MADDE 21 — ic detay kullaniciya gitmez.
    console.error("[create-order] Hata:", error);
    return {
      ok: false,
      message: "Siparis olusturulamadi. Lutfen tekrar deneyin.",
      code: "UNKNOWN",
    };
  }
}

/** Kullaniciya gosterilebilir checkout hatasi. */
class CheckoutError extends Error {
  readonly code: CreateOrderErrorCode;
  readonly productName?: string;
  readonly remaining?: number;

  constructor(
    message: string,
    code: CreateOrderErrorCode,
    extra: { productName?: string; remaining?: number } = {},
  ) {
    super(message);
    this.name = "CheckoutError";
    this.code = code;
    this.productName = extra.productName;
    this.remaining = extra.remaining;
  }
}
