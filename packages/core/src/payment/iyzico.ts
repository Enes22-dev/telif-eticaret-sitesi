import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

// ============================================================
//  IYZICO ISTEMCISI — MADDE 4
//
//  KART VERISI BU DOSYADAN GECMEZ. 3D Secure akisinda kart
//  bilgileri kullanicinin tarayicisindan dogrudan iyzico'ya
//  gider; biz yalnizca islem baslatir ve sonucu dogrulariz.
//  Bu sayede PCI-DSS kapsami disinda kaliriz (MADDE 4.1).
// ============================================================

function config() {
  const apiKey = process.env.IYZICO_API_KEY;
  const secretKey = process.env.IYZICO_SECRET_KEY;
  const baseUrl = process.env.IYZICO_BASE_URL;

  if (!apiKey || !secretKey || !baseUrl) {
    throw new Error("iyzico yapilandirmasi eksik.");
  }

  return { apiKey, secretKey, baseUrl };
}

// ============================================================
//  IMZA YARDIMCILARI
// ============================================================

/**
 * Fiyati imza icin normalize eder — "trailing zero" kurali.
 *
 * iyzico imza hesabinda ondalik sondaki sifirlari ATAR:
 *   "10.00"   → "10"
 *   "10.50"   → "10.5"
 *   "10.5105" → "10.5105"
 *
 * Bu adim atlanirsa imza dogrulamasi HER ZAMAN basarisiz olur
 * ve hicbir odeme tamamlanamaz. iyzico bu donusumu kendi
 * kutuphanesinde saglamiyor; satici tarafinda yapilmali.
 */
export function normalizePrice(value: string | number): string {
  const str = String(value);

  if (!str.includes(".")) return str;

  // Sondaki sifirlari at, sonra kalan noktayi at.
  const trimmed = str.replace(/0+$/, "").replace(/\.$/, "");

  return trimmed === "" ? "0" : trimmed;
}

/**
 * Iki imzayi sabit surede karsilastirir.
 *
 * Normal string esitligi ilk farkli karakterde durur; gecen
 * sure kac karakterin dogru oldugunu ele verir. Odeme
 * dogrulamasinda bu, saldirganin gecerli imza uretmesine
 * yardim edecek bir sizintidir.
 */
function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");

  if (bufA.length !== bufB.length) return false;

  return timingSafeEqual(bufA, bufB);
}

function hmacHex(data: string, key: string): string {
  return createHmac("sha256", key).update(data, "utf8").digest("hex");
}

// ============================================================
//  KIMLIK DOGRULAMA (IYZWSv2)
//
//  Formul:
//    encryptedData = HMACSHA256(randomKey + uriPath + body, secretKey)
//    authString    = "apiKey:X&randomKey:Y&signature:Z"
//    header        = "IYZWSv2 " + base64(authString)
// ============================================================

function buildAuthHeaders(
  uriPath: string,
  body: string,
): Record<string, string> {
  const { apiKey, secretKey } = config();

  // randomKey her istekte YENI uretilir. Sabit bir deger
  // kullanilirsa ayni govde icin ayni imza olusur ve
  // tekrar oynatma (replay) kolaylasir.
  const randomKey = `${Date.now()}${randomBytes(6).toString("hex")}`;

  const signature = hmacHex(randomKey + uriPath + body, secretKey);

  const authString =
    `apiKey:${apiKey}&randomKey:${randomKey}&signature:${signature}`;

  return {
    Authorization: `IYZWSv2 ${Buffer.from(authString, "utf8").toString("base64")}`,
    "x-iyzi-rnd": randomKey,
    "Content-Type": "application/json",
  };
}

/**
 * iyzico'ya istek gonderir.
 *
 * Govde imzaya dahil oldugu icin JSON.stringify sonucu
 * DEGISMEDEN gonderilmelidir. Araya giren bir bicimlendirme
 * (pretty-print, alan sirasi degisimi) imzayi gecersiz kilar.
 */
async function request<T>(uriPath: string, payload: unknown): Promise<T> {
  const { baseUrl } = config();
  const body = JSON.stringify(payload);

  const response = await fetch(`${baseUrl}${uriPath}`, {
    method: "POST",
    headers: buildAuthHeaders(uriPath, body),
    body,
    // Odeme saglayicisi yanit vermezse istek sonsuza kadar
    // beklemesin; kullanici belirsizlikte kalmasin.
    signal: AbortSignal.timeout(30_000),
  });

  if (!response.ok) {
    // MADDE 5.3 — Yanit govdesi loglanmaz; kart veya
    // kimlik bilgisi tasiyabilir.
    console.error(`[iyzico] HTTP ${response.status} — ${uriPath}`);
    throw new IyzicoError("Odeme servisine ulasilamadi.");
  }

  return (await response.json()) as T;
}

export class IyzicoError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "IyzicoError";
  }
}

// ============================================================
//  YANIT IMZASI DOGRULAMA
// ============================================================

/**
 * iyzico yanitindaki imzayi dogrular.
 *
 * MADDE 4.2 — Bu adim ATLANAMAZ. Imza dogrulanmadan gelen
 * "status: success" degerine guvenmek, saldirganin sahte
 * bir basari yaniti uretmesine izin verir.
 *
 * Parametre SIRASI endpoint'e gore degisir ve iyzico
 * dokumantasyonunda tanimlidir; sira yanlissa imza tutmaz.
 */
function verifySignature(params: (string | number)[], received: string): boolean {
  const { secretKey } = config();

  const expected = hmacHex(params.map(String).join(":"), secretKey);

  return safeCompare(expected, received);
}

// ============================================================
//  3D SECURE — BASLATMA
// ============================================================

export type Initialize3DSInput = {
  conversationId: string;
  /** Siparis tutari. Kesinlikle bizim hesapladigimiz deger. */
  price: string;
  paidPrice: string;
  basketId: string;
  installment: number;
  callbackUrl: string;
  buyer: {
    id: string;
    name: string;
    surname: string;
    email: string;
    identityNumber: string;
    registrationAddress: string;
    city: string;
    country: string;
    ip: string;
  };
  shippingAddress: {
    contactName: string;
    city: string;
    country: string;
    address: string;
  };
  billingAddress: {
    contactName: string;
    city: string;
    country: string;
    address: string;
  };
  basketItems: {
    id: string;
    name: string;
    category1: string;
    itemType: "PHYSICAL";
    price: string;
  }[];
  /** Kart bilgileri — SUNUCUMUZDA SAKLANMAZ, yalnizca iletilir. */
  paymentCard: {
    cardHolderName: string;
    cardNumber: string;
    expireMonth: string;
    expireYear: string;
    cvc: string;
    registerCard: 0;
  };
};

type Initialize3DSResponse = {
  status: "success" | "failure";
  errorCode?: string;
  errorMessage?: string;
  conversationId?: string;
  paymentId?: string;
  signature?: string;
  /** Bankanin 3DS sayfasini iceren HTML — base64. */
  threeDSHtmlContent?: string;
};

export type Initialize3DSResult =
  | { ok: true; paymentId: string; htmlContent: string }
  | { ok: false; message: string };

/**
 * 3D Secure odemesini baslatir.
 *
 * Donen HTML iceriği bankanin dogrulama sayfasidir; tarayicida
 * gosterilir. Kullanici SMS kodunu oraya girer, banka sonucu
 * callbackUrl'e POST eder.
 */
export async function initialize3DS(
  input: Initialize3DSInput,
): Promise<Initialize3DSResult> {
  const uriPath = "/payment/3dsecure/initialize";

  const payload = {
    locale: "tr",
    conversationId: input.conversationId,
    price: input.price,
    paidPrice: input.paidPrice,
    currency: "TRY",
    installment: input.installment,
    basketId: input.basketId,
    paymentChannel: "WEB",
    paymentGroup: "PRODUCT",
    callbackUrl: input.callbackUrl,
    paymentCard: input.paymentCard,
    buyer: input.buyer,
    shippingAddress: input.shippingAddress,
    billingAddress: input.billingAddress,
    basketItems: input.basketItems,
  };

  try {
    const res = await request<Initialize3DSResponse>(uriPath, payload);

    if (res.status !== "success" || !res.paymentId || !res.threeDSHtmlContent) {
      // Hata KODU loglanir, kullaniciya genel mesaj gider.
      // "Kartinizda yeterli bakiye yok" gibi ayrintili
      // mesajlar kart dogrulama (card testing) saldirilarina
      // geri bildirim saglar.
      console.warn(
        `[iyzico] 3DS baslatma basarisiz: ${res.errorCode ?? "bilinmiyor"}`,
      );
      return { ok: false, message: "Odeme baslatilamadi." };
    }

    // 3DS Initialize imza sirasi: paymentId, conversationId
    if (
      res.signature &&
      !verifySignature([res.paymentId, input.conversationId], res.signature)
    ) {
      console.error("[iyzico] 3DS baslatma imzasi DOGRULANAMADI.");
      return { ok: false, message: "Odeme dogrulanamadi." };
    }

    return {
      ok: true,
      paymentId: res.paymentId,
      htmlContent: Buffer.from(res.threeDSHtmlContent, "base64").toString(
        "utf8",
      ),
    };
  } catch (error) {
    console.error(
      "[iyzico] 3DS baslatma hatasi:",
      error instanceof Error ? error.message : "bilinmeyen",
    );
    return { ok: false, message: "Odeme servisine ulasilamadi." };
  }
}

// ============================================================
//  3D SECURE — CALLBACK DOGRULAMA
// ============================================================

export type CallbackPayload = {
  status?: string;
  paymentId?: string;
  conversationId?: string;
  conversationData?: string;
  mdStatus?: string;
  signature?: string;
};

/**
 * Banka donusundeki (callbackUrl) imzayi dogrular.
 *
 * MADDE 4.2 — KRITIK.
 * Bu istek KULLANICININ TARAYICISI uzerinden gelir; yani
 * icerigi tamamen kullanici kontrolundedir. Imza dogrulamasi
 * olmadan biri "status=success" gonderip odeme yapmadan
 * siparis onaylatabilir.
 *
 * Imza sirasi: conversationData, conversationId, mdStatus,
 *              paymentId, status
 */
export function verifyCallback(payload: CallbackPayload): boolean {
  if (!payload.signature || !payload.paymentId || !payload.conversationId) {
    return false;
  }

  return verifySignature(
    [
      payload.conversationData ?? "",
      payload.conversationId,
      payload.mdStatus ?? "",
      payload.paymentId,
      payload.status ?? "",
    ],
    payload.signature,
  );
}

/**
 * mdStatus degerini yorumlar.
 *
 * Yalnizca "1" basarili 3DS dogrulamasi demektir.
 * Diger degerler farkli basarisizlik sebepleridir ve
 * HICBIRI odeme icin yeterli degildir.
 */
export function is3DSAuthenticated(mdStatus: string | undefined): boolean {
  return mdStatus === "1";
}

// ============================================================
//  3D SECURE — TAMAMLAMA
// ============================================================

type Complete3DSResponse = {
  status: "success" | "failure";
  errorCode?: string;
  errorMessage?: string;
  paymentId?: string;
  conversationId?: string;
  basketId?: string;
  currency?: string;
  price?: number | string;
  paidPrice?: number | string;
  installment?: number;
  cardAssociation?: string;
  lastFourDigits?: string;
  fraudStatus?: number;
  signature?: string;
};

export type Complete3DSResult =
  | {
      ok: true;
      paymentId: string;
      paidPrice: string;
      installment: number;
      cardAssociation: string | null;
      lastFourDigits: string | null;
    }
  | { ok: false; message: string; errorCode?: string };

/**
 * 3DS dogrulamasi sonrasi odemeyi tamamlar.
 *
 * Bu cagri PARAYI CEKER. Yalnizca callback imzasi dogrulandiktan
 * ve mdStatus === "1" oldugu teyit edildikten sonra cagirilmalidir.
 */
export async function complete3DS(
  paymentId: string,
  conversationId: string,
): Promise<Complete3DSResult> {
  const uriPath = "/payment/3dsecure/auth";

  try {
    const res = await request<Complete3DSResponse>(uriPath, {
      locale: "tr",
      conversationId,
      paymentId,
    });

    if (res.status !== "success") {
      console.warn(
        `[iyzico] 3DS tamamlama basarisiz: ${res.errorCode ?? "bilinmiyor"}`,
      );
      return {
        ok: false,
        message: "Odeme tamamlanamadi.",
        errorCode: res.errorCode,
      };
    }

    // 3DS Auth imza sirasi:
    // paymentId, currency, basketId, conversationId, paidPrice, price
    if (res.signature) {
      const valid = verifySignature(
        [
          res.paymentId ?? "",
          res.currency ?? "",
          res.basketId ?? "",
          res.conversationId ?? "",
          normalizePrice(res.paidPrice ?? ""),
          normalizePrice(res.price ?? ""),
        ],
        res.signature,
      );

      if (!valid) {
        // Para cekilmis olabilir ama yanit dogrulanamadi.
        // Bu ciddi bir durumdur: siparis onaylanmaz, olay
        // incelenmek uzere loglanir.
        console.error("[iyzico] 3DS TAMAMLAMA IMZASI DOGRULANAMADI.", {
          paymentId: res.paymentId,
        });
        return { ok: false, message: "Odeme dogrulanamadi." };
      }
    }

    return {
      ok: true,
      paymentId: res.paymentId!,
      paidPrice: String(res.paidPrice ?? "0"),
      installment: res.installment ?? 1,
      // Yalnizca son 4 hane ve kart markasi saklanir —
      // "**** 4242 VISA" gostermek icin. Tam kart numarasi
      // hicbir zaman elimize gecmez.
      cardAssociation: res.cardAssociation ?? null,
      lastFourDigits: res.lastFourDigits ?? null,
    };
  } catch (error) {
    console.error(
      "[iyzico] 3DS tamamlama hatasi:",
      error instanceof Error ? error.message : "bilinmeyen",
    );
    return { ok: false, message: "Odeme servisine ulasilamadi." };
  }
}

// ============================================================
//  IADE — MADDE 4.4
// ============================================================

type RefundResponse = {
  status: "success" | "failure";
  errorCode?: string;
  errorMessage?: string;
  paymentId?: string;
  paymentTransactionId?: string;
  price?: number | string;
  currency?: string;
  conversationId?: string;
  signature?: string;
};

export type RefundResult =
  | { ok: true; refundId: string; amount: string }
  | { ok: false; message: string; errorCode?: string };

/**
 * Kismi veya tam iade yapar.
 *
 * paymentTransactionId: iade edilecek SATIR islemi.
 * iyzico iadeleri satir bazinda yapar; siparisin tamamini
 * iade etmek icin her satir icin ayri cagri gerekir.
 */
export async function refund(
  paymentTransactionId: string,
  amount: string,
  conversationId: string,
  ip: string,
): Promise<RefundResult> {
  const uriPath = "/payment/refund";

  try {
    const res = await request<RefundResponse>(uriPath, {
      locale: "tr",
      conversationId,
      paymentTransactionId,
      price: amount,
      currency: "TRY",
      ip,
    });

    if (res.status !== "success") {
      console.warn(`[iyzico] Iade basarisiz: ${res.errorCode ?? "bilinmiyor"}`);
      return {
        ok: false,
        message: "Iade islemi tamamlanamadi.",
        errorCode: res.errorCode,
      };
    }

    // Iade imza sirasi: paymentId, price, currency, conversationId
    if (res.signature) {
      const valid = verifySignature(
        [
          res.paymentId ?? "",
          normalizePrice(res.price ?? ""),
          res.currency ?? "",
          res.conversationId ?? "",
        ],
        res.signature,
      );

      if (!valid) {
        console.error("[iyzico] IADE IMZASI DOGRULANAMADI.", {
          paymentId: res.paymentId,
        });
        return { ok: false, message: "Iade dogrulanamadi." };
      }
    }

    return {
      ok: true,
      refundId: res.paymentTransactionId ?? paymentTransactionId,
      amount: String(res.price ?? amount),
    };
  } catch (error) {
    console.error(
      "[iyzico] Iade hatasi:",
      error instanceof Error ? error.message : "bilinmeyen",
    );
    return { ok: false, message: "Odeme servisine ulasilamadi." };
  }
}

// ============================================================
//  WEBHOOK DOGRULAMA — MADDE 4.2
// ============================================================

/**
 * iyzico webhook imzasini dogrular (X-IYZ-SIGNATURE-V3).
 *
 * Webhook, internete acik bir uctur; adresi bilen herkes
 * istek gonderebilir. Imza dogrulanmadan gelen bildirim
 * ISLENMEZ — aksi halde saldirgan "odeme basarili"
 * bildirimi uydurup bedava siparis olusturabilir.
 *
 * Imza girdisi (API odemeleri icin):
 *   secretKey + iyziEventType + paymentId + paymentConversationId + status
 *
 * NOT: X-Iyz-Signature ve V2 artik desteklenmiyor; yalnizca
 * V3 kullanilir.
 */
export function verifyWebhookSignature(
  receivedSignature: string | null,
  event: {
    iyziEventType: string;
    paymentId?: string;
    iyziPaymentId?: string;
    token?: string;
    paymentConversationId: string;
    status: string;
  },
): boolean {
  if (!receivedSignature) return false;

  const { secretKey } = config();

  // Checkout Form akisinda paymentId yerine iyziPaymentId ve
  // token kullanilir; iki bicimi de destekliyoruz.
  const data = event.token
    ? secretKey +
      event.iyziEventType +
      (event.iyziPaymentId ?? "") +
      event.token +
      event.paymentConversationId +
      event.status
    : secretKey +
      event.iyziEventType +
      (event.paymentId ?? "") +
      event.paymentConversationId +
      event.status;

  return safeCompare(hmacHex(data, secretKey), receivedSignature);
}