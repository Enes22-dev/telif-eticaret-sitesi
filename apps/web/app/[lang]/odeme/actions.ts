"use server";

import { prisma } from "@telif-eticaret/db";
import { z } from "zod";
import {
  requireSession,
  createOrder,
  initialize3DS,
  normalizePrice,
  getClientIp,
  getUserAgent,
  checkRateLimit,
  logSecurityEvent,
  decrypt,
  rememberUserLocale,
} from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";
import { countryName } from "@/lib/country-codes";
import type { Dictionary } from "@/i18n/dictionaries/tr";

/**
 * TC kimlik no artik DB'de AES-256-GCM ile sifreli duruyor
 * (bkz. packages/core/src/order/create.ts). Burada geri cozuluyor.
 *
 * try/catch ile GERIYE DONUK UYUMLULUK: bu degisiklikten ONCE
 * olusturulmus, hala PENDING_PAYMENT durumundaki bir siparis
 * ayni idempotencyKey ile tekrar denenirse (agin kesilmesi,
 * sayfa yenileme) DB'deki deger hala DUZ METIN olabilir.
 * decrypt() bicim uyusmazliginda hata firlatir; bu durumda
 * degeri oldugu gibi (duz metin) kullaniriz — odeme akisini
 * cokertmek yerine.
 */
function decryptTcKimlik(value: string | null): string | null {
  if (!value) return value;
  try {
    return decrypt(value);
  } catch {
    return value;
  }
}

// ============================================================
//  ARAYUZ SOZLESMESI
//
//  startCheckoutAction(_, fd)
//    name="addressId"
//    name="paymentMethod"      "CARD" | "BANK_TRANSFER"
//    name="idempotencyKey"     istemcide bir kez uretilir
//    name="installment"        1, 2, 3, 6, 9, 12
//    name="invoiceType"        "INDIVIDUAL" | "CORPORATE"
//    name="invoiceTitle"       kurumsal ise
//    name="invoiceTaxNumber"   kurumsal ise
//    name="invoiceTaxOffice"   kurumsal ise
//    name="invoiceTcKimlik"    bireysel ise
//    name="notes"
//    --- KART (yalnizca CARD icin) ---
//    name="cardHolderName" "cardNumber" "expireMonth"
//    name="expireYear" "cvc"
//
//  Donen deger:
//    { status: "3ds", html }       → bankanin 3DS sayfasi
//    { status: "bank_transfer", orderNumber, iban }
//    { status: "error", message }
//
//  KART BILGILERI SUNUCUDA SAKLANMAZ. Yalnizca iyzico'ya
//  iletilir ve bellekten dusur.
// ============================================================

export type CheckoutState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "3ds"; html: string }
  | { status: "bank_transfer"; orderNumber: string; grandTotal: string };

const checkoutSchema = z.object({
  addressId: z.string().min(1).max(40),
  paymentMethod: z.enum(["CARD", "BANK_TRANSFER"]),
  idempotencyKey: z.string().min(16).max(64),
  installment: z.coerce.number().int().refine(
    (v) => [1, 2, 3, 6, 9, 12].includes(v),
    "Gecersiz taksit secenegi.",
  ),
  invoiceType: z.enum(["INDIVIDUAL", "CORPORATE"]),
  invoiceTitle: z.string().trim().max(200).optional().or(z.literal("")),
  invoiceTaxNumber: z.string().trim().max(20).optional().or(z.literal("")),
  invoiceTaxOffice: z.string().trim().max(100).optional().or(z.literal("")),
  invoiceTcKimlik: z.string().trim().max(11).optional().or(z.literal("")),
  notes: z.string().trim().max(500).optional().or(z.literal("")),
});

/**
 * Kart alanlari.
 *
 * Bu semanin ciktisi HICBIR YERDE loglanmaz, DB'ye yazilmaz,
 * hata mesajina konmaz. Yalnizca iyzico istegine gecirilir.
 */
const cardSchema = z.object({
  cardHolderName: z.string().trim().min(3).max(100),
  cardNumber: z.string().trim().regex(/^\d{15,19}$/, "Gecersiz kart numarasi."),
  expireMonth: z.string().trim().regex(/^(0[1-9]|1[0-2])$/, "Gecersiz ay."),
  expireYear: z.string().trim().regex(/^\d{4}$/, "Gecersiz yil."),
  cvc: z.string().trim().regex(/^\d{3,4}$/, "Gecersiz CVC."),
});

/**
 * createOrder hatasini musterinin dilinde yazar. Core Turkce
 * `message` da doner; burada yalnizca `code` esas alinir.
 */
function orderErrorMessage(
  t: Dictionary,
  order: { code: string; productName?: string; remaining?: number },
): string {
  const m = t.checkoutMsg;
  switch (order.code) {
    case "ADDRESS_NOT_FOUND":
      return m.addressNotFound;
    case "CART_EMPTY":
      return t.couponMsg.cartEmpty;
    case "PRODUCT_UNAVAILABLE":
      return order.productName
        ? m.productUnavailable(order.productName)
        : t.cartMsg.noLongerForSale;
    case "INSUFFICIENT_STOCK":
      return m.insufficientStock(order.productName ?? "", order.remaining ?? 0);
    case "INVALID_TOTAL":
      return m.invalidTotal;
    case "COUPON_EXHAUSTED":
      return m.couponExhausted;
    default:
      return m.orderFailed;
  }
}

export async function startCheckoutAction(
  _prev: CheckoutState,
  formData: FormData,
): Promise<CheckoutState> {
  const { locale, t } = await getI18n();
  const session = await requireSession();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // Odeme baslatma pahali bir islemdir ve kart deneme
  // (card testing) saldirilarina hedef olur. Ayri ve
  // siki bir limit uyguluyoruz.
  const rl = await checkRateLimit("api", `checkout:${session.user.id}`);
  if (!rl.success) {
    await logSecurityEvent({
      type: "RATE_LIMIT_EXCEEDED",
      userId: session.user.id,
      ipAddress: ip,
      userAgent,
      detail: "checkout",
    });
    return {
      status: "error",
      message: t.errors.tooManyAttempts,
    };
  }

  const parsed = checkoutSchema.safeParse({
    addressId: formData.get("addressId"),
    paymentMethod: formData.get("paymentMethod"),
    idempotencyKey: formData.get("idempotencyKey"),
    installment: formData.get("installment") ?? 1,
    invoiceType: formData.get("invoiceType") ?? "INDIVIDUAL",
    invoiceTitle: formData.get("invoiceTitle") ?? "",
    invoiceTaxNumber: formData.get("invoiceTaxNumber") ?? "",
    invoiceTaxOffice: formData.get("invoiceTaxOffice") ?? "",
    invoiceTcKimlik: formData.get("invoiceTcKimlik") ?? "",
    notes: formData.get("notes") ?? "",
  });

  if (!parsed.success) {
    return { status: "error", message: t.checkoutMsg.checkForm };
  }

  const d = parsed.data;

  // Kurumsal faturada vergi bilgisi zorunlu.
  if (d.invoiceType === "CORPORATE" && (!d.invoiceTitle || !d.invoiceTaxNumber)) {
    return {
      status: "error",
      message: t.checkoutMsg.corporateRequired,
    };
  }

  // Havalede taksit olmaz.
  if (d.paymentMethod === "BANK_TRANSFER" && d.installment !== 1) {
    return { status: "error", message: t.checkoutMsg.noInstallmentForTransfer };
  }

  // --- SIPARISI OLUSTUR ---
  // Sonraki e-postalar (stoga geldi, guvenlik) bu dilde gitsin.
  await rememberUserLocale(session.user.id, locale);

  // Stok rezervasyonu, kupon harcamasi ve fiyat snapshot'i
  // burada TEK TRANSACTION icinde yapilir.
  const order = await createOrder({
    userId: session.user.id,
    addressId: d.addressId,
    paymentMethod: d.paymentMethod,
    idempotencyKey: d.idempotencyKey,
    invoice: {
      type: d.invoiceType,
      title: d.invoiceTitle || null,
      tcKimlik: d.invoiceTcKimlik || null,
      taxNumber: d.invoiceTaxNumber || null,
      taxOffice: d.invoiceTaxOffice || null,
    },
    notes: d.notes || null,
    locale,
  });

  if (!order.ok) {
    return { status: "error", message: orderErrorMessage(t, order) };
  }

  // --- HAVALE / EFT ---
  // MADDE 4.2: "Havale yaptim" beyani siparisi ONAYLAMAZ.
  // Siparis PENDING_PAYMENT'ta bekler; yonetici banka
  // mutabakatini yapip elle onaylar.
  if (d.paymentMethod === "BANK_TRANSFER") {
    await prisma.order.update({
      where: { id: order.orderId },
      data: { bankTransferDeclaredAt: new Date() },
    });

    return {
      status: "bank_transfer",
      orderNumber: order.orderNumber,
      grandTotal: order.grandTotal,
    };
  }

  // --- KART ODEMESI ---
  const cardParsed = cardSchema.safeParse({
    cardHolderName: formData.get("cardHolderName"),
    cardNumber: String(formData.get("cardNumber") ?? "").replace(/\s/g, ""),
    expireMonth: formData.get("expireMonth"),
    expireYear: formData.get("expireYear"),
    cvc: formData.get("cvc"),
  });

  if (!cardParsed.success) {
    // Kart bilgisi hatasinda siparis PENDING_PAYMENT'ta kalir.
    // Suresi dolan rezervasyon isi stogu geri verir.
    return { status: "error", message: t.checkoutMsg.checkCard };
  }

  // iyzico'ya gonderilecek veriyi siparisTEN okuyoruz —
  // form'dan degil. Tutarlar ve satirlar sunucuda hesaplandi.
  const orderData = await prisma.order.findUnique({
    where: { id: order.orderId },
    select: {
      id: true,
      orderNumber: true,
      grandTotal: true,
      subtotal: true,
      shipFullName: true,
      shipCountry: true,
      shipCity: true,
      shipFullAddress: true,
      invoiceTcKimlik: true,
      items: {
        select: {
          id: true,
          productName: true,
          unitPrice: true,
          quantity: true,
          lineTotal: true,
        },
      },
      user: { select: { id: true, fullName: true, email: true, phone: true } },
    },
  });

  if (!orderData) {
    return { status: "error", message: t.checkoutMsg.orderNotFound };
  }

  // Yurt disi teslimat acik: iyzico ulkeyi ad olarak ister
  // (Ingilizce). Eski kayitlar "TR" → "Turkey".
  const iyzicoCountry = countryName(orderData.shipCountry, "en");

  const nameParts = orderData.user.fullName.trim().split(/\s+/);
  const surname = nameParts.length > 1 ? nameParts.pop()! : "-";
  const name = nameParts.join(" ") || orderData.user.fullName;

  // iyzico basketItems TOPLAMI, price ile ESLESMELI.
  // Kargo ve indirim paidPrice'a yansir; price sepet
  // satirlarinin toplamidir.
  const basketItems = orderData.items.map((item) => ({
    id: item.id,
    name: item.productName.slice(0, 100),
    category1: "Nargile",
    itemType: "PHYSICAL" as const,
    price: normalizePrice(item.lineTotal.toFixed(2)),
  }));

  const result = await initialize3DS({
    conversationId: orderData.orderNumber,
    price: normalizePrice(orderData.subtotal.toFixed(2)),
    paidPrice: normalizePrice(orderData.grandTotal.toFixed(2)),
    basketId: orderData.orderNumber,
    installment: d.installment,
    callbackUrl: `${process.env.NEXT_PUBLIC_APP_URL}/api/odeme/callback?lang=${locale}`,
    buyer: {
      id: orderData.user.id,
      name,
      surname,
      email: orderData.user.email,
      // TC kimlik zorunlu alan; yoksa iyzico'nun kabul ettigi
      // varsayilan deger gonderilir.
      identityNumber: decryptTcKimlik(orderData.invoiceTcKimlik) || "11111111111",
      registrationAddress: orderData.shipFullAddress.slice(0, 200),
      city: orderData.shipCity,
      country: iyzicoCountry,
      ip,
    },
    shippingAddress: {
      contactName: orderData.shipFullName,
      city: orderData.shipCity,
      country: iyzicoCountry,
      address: orderData.shipFullAddress.slice(0, 200),
    },
    billingAddress: {
      contactName: orderData.shipFullName,
      city: orderData.shipCity,
      country: iyzicoCountry,
      address: orderData.shipFullAddress.slice(0, 200),
    },
    basketItems,
    paymentCard: { ...cardParsed.data, registerCard: 0 },
  });

  if (!result.ok) {
    await logSecurityEvent({
      type: "PAYMENT_EVENT",
      userId: session.user.id,
      ipAddress: ip,
      userAgent,
      detail: `3DS baslatma basarisiz — siparis ${orderData.orderNumber}`,
    });
    // Bankanin/iyzico'nun mesaji Turkce gelir; diger dillerde
    // genel bir mesaj gosterilir.
    return {
      status: "error",
      message: locale === "tr" ? result.message : t.checkoutMsg.paymentFailed,
    };
  }

  // iyzico paymentId'sini kaydediyoruz: callback geldiginde
  // hangi siparise ait oldugunu eslestirmek icin gerekli.
  await prisma.payment.updateMany({
    where: { orderId: orderData.id },
    data: {
      providerPaymentId: result.paymentId,
      providerConversationId: orderData.orderNumber,
      installment: d.installment,
      status: "PENDING",
    },
  });

  await logSecurityEvent({
    type: "PAYMENT_EVENT",
    userId: session.user.id,
    ipAddress: ip,
    userAgent,
    detail: `3DS baslatildi — siparis ${orderData.orderNumber}`,
  });

  // Bankanin 3DS sayfasi. Tarayicida gosterilir; kullanici
  // SMS kodunu girer, banka sonucu callback'e POST eder.
   // Bankanin 3DS sayfasi. Tarayicida gosterilir; kullanici
  // SMS kodunu girer, banka sonucu callback'e POST eder.
  return { status: "3ds", html: result.htmlContent };
}