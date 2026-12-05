"use server";

import { prisma } from "@telif-eticaret/db";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import {
  requireSession,
  requireStepUp,
  consumeStepUp,
  StepUpRequiredError,
  revokeAllUserSessions,
  clearSessionCookie,
  getStorage,
  buildStoragePath,
  generateSafeFilename,
  getClientIp,
  getUserAgent,
  checkRateLimit,
  logSecurityEvent,
} from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";
import { countryName } from "@/lib/country-codes";
import { EXPORT_TEXT } from "./export-text";

// ============================================================
//  KVKK HAKLARI — MADDE 15
//
//  Bu iki ozellik yasal zorunluluktur, ancak yanlis
//  uygulandiginda KENDILERI birer saldiri yuzeyine donusur:
//    - "Verilerimi indir" tum kisisel veriyi tek dosyada toplar
//    - "Hesabimi sil" geri alinamaz bir islemdir
//
//  Ikisi de step-up auth ister.
// ============================================================

export type KvkkState =
  | { status: "idle" }
  | { status: "error"; message: string; needsStepUp?: boolean }
  | { status: "success"; message: string; downloadUrl?: string };


/** Veri dokumu (.txt) icinde kullanilan tarih bicimi. */
function formatDateTime(date: Date, intl: string): string {
  return date.toLocaleString(intl, {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ============================================================
//  VERILERIMI INDIR — MADDE 15.1
// ============================================================

/** Indirme baglantisinin gecerlilik suresi. */
const EXPORT_TTL_SECONDS = 15 * 60;

export async function requestDataExportAction(
  _prev: KvkkState,
  _formData: FormData,
): Promise<KvkkState> {
  // Dokum musterinin o anki dilinde uretilir (bkz. export-text.ts).
  const { t, locale, intl } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // MADDE 15.1 — Step-up ZORUNLU.
  // Calinmis bir oturum tek tikla eksiksiz kisisel veri
  // dokumu vermemeli.
  let stepUp: { sessionId: string; userId: string };
  try {
    stepUp = await requireStepUp();
  } catch (error) {
    if (error instanceof StepUpRequiredError) {
      return { status: "error", message: error.message, needsStepUp: true };
    }
    throw error;
  }

  // Ayda 2 talep. Islem pahalidir ve kotuye kullanimi
  // sunucuyu zorlar.
  const rl = await checkRateLimit("dataExport", stepUp.userId);
  if (!rl.success) {
    return {
      status: "error",
      message: t.privacyMsg.exportLimit,
    };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: stepUp.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        phone: true,
        emailVerified: true,
        marketingEmailConsent: true,
        marketingSmsConsent: true,
        consentUpdatedAt: true,
        createdAt: true,
        locale: true,
        addresses: {
          where: { deletedAt: null },
          select: {
            title: true,
            fullName: true,
            phone: true,
            country: true,
            city: true,
            district: true,
            neighborhood: true,
            fullAddress: true,
            postalCode: true,
            createdAt: true,
          },
        },
        orders: {
          where: { deletedAt: null },
          select: {
            orderNumber: true,
            status: true,
            paymentMethod: true,
            subtotal: true,
            discountTotal: true,
            shippingFee: true,
            grandTotal: true,
            couponCode: true,
            shipFullName: true,
            shipCountry: true,
            shipCity: true,
            shipDistrict: true,
            shipFullAddress: true,
            invoiceNumber: true,
            trackingNumber: true,
            createdAt: true,
            items: {
              select: {
                productName: true,
                variantName: true,
                unitPrice: true,
                quantity: true,
                lineTotal: true,
              },
            },
          },
        },
        favorites: {
          select: {
            createdAt: true,
            product: { select: { name: true, slug: true } },
          },
        },
        sessions: {
          where: { revokedAt: null },
          select: {
            ipAddress: true,
            deviceLabel: true,
            lastActive: true,
            createdAt: true,
          },
        },
      },
    });

    if (!user) return { status: "error", message: t.errors.generic };

    // MADDE 5.3 — Disa aktarima ASLA girmeyenler:
    // passwordHash, twoFactorSecret, twoFactorBackupCodes,
    // session tokenHash, kart bilgisi, iyzico referanslari.
    // Bunlar "kisisel veri" degil, kimlik dogrulama sirlaridir;
    // dosyaya konursa dosyanin kendisi bir risk haline gelir.
    //
    // FORMAT: duz metin (.txt), JSON DEGIL. Kullanicinin
    // cogu ek yazilim olmadan cift tiklayip okuyabilecegi,
    // "kisisel veri" beklentisine uyan bir dokum bu.
    const line = "-".repeat(48);
    const section = (title: string) => `\n${line}\n${title}\n${line}\n`;
    const x = EXPORT_TEXT[locale];
    const bool = (v: boolean | null | undefined) => (v ? x.yes : x.no);
    const money = (v: { toFixed: (n: number) => string }) =>
      locale === "tr" ? `${v.toFixed(2)} TL` : `₺${v.toFixed(2)}`;
    const when = (d: Date) => formatDateTime(d, intl);
    const country = (iso2: string) => `${countryName(iso2, intl)} (${iso2})`;
    const pay = (m: string) => (m === "CARD" ? x.card : m === "BANK_TRANSFER" ? x.bankTransfer : m);

    const lines: string[] = [];
    lines.push(x.title);
    lines.push(`${x.exportedAt}: ${when(new Date())}`);

    lines.push(section(x.account));
    lines.push(`${x.email}: ${user.email}`);
    lines.push(`${x.fullName}: ${user.fullName}`);
    lines.push(`${x.phone}: ${user.phone}`);
    lines.push(`${x.emailVerified}: ${bool(Boolean(user.emailVerified))}`);
    lines.push(`${x.registeredAt}: ${when(user.createdAt)}`);
    lines.push(`${x.language}: ${user.locale}`);

    lines.push(section(x.consents));
    lines.push(`${x.emailConsent}: ${bool(user.marketingEmailConsent)}`);
    lines.push(`${x.smsConsent}: ${bool(user.marketingSmsConsent)}`);
    lines.push(
      `${x.lastUpdated}: ${user.consentUpdatedAt ? when(user.consentUpdatedAt) : "—"}`,
    );

    lines.push(section(x.addresses(user.addresses.length)));
    if (user.addresses.length === 0) {
      lines.push(x.noAddresses);
    }
    user.addresses.forEach((a, i) => {
      lines.push(`${i + 1}) ${a.title}`);
      lines.push(`   ${x.fullName}: ${a.fullName}`);
      lines.push(`   ${x.phone}: ${a.phone}`);
      lines.push(
        `   ${x.address}: ${a.fullAddress}${a.neighborhood ? `, ${a.neighborhood}` : ""}, ${a.district} / ${a.city}${a.postalCode ? ` (${a.postalCode})` : ""}`,
      );
      lines.push(`   ${x.country}: ${country(a.country)}`);
      lines.push(`   ${x.addedAt}: ${when(a.createdAt)}`);
    });

    lines.push(section(x.orders(user.orders.length)));
    if (user.orders.length === 0) {
      lines.push(x.noOrders);
    }
    user.orders.forEach((o, i) => {
      lines.push(`${i + 1}) ${o.orderNumber} — ${t.orderStatus[o.status]}`);
      lines.push(`   ${x.date}: ${when(o.createdAt)}`);
      lines.push(`   ${x.paymentMethod}: ${pay(o.paymentMethod)}`);
      lines.push(
        `   ${x.subtotal}: ${money(o.subtotal)} · ${x.discount}: ${money(o.discountTotal)} · ${x.shipping}: ${money(o.shippingFee)} · ${x.total}: ${money(o.grandTotal)}`,
      );
      if (o.couponCode) lines.push(`   ${x.coupon}: ${o.couponCode}`);
      lines.push(
        `   ${x.delivery}: ${o.shipFullName} — ${o.shipFullAddress}, ${o.shipDistrict} / ${o.shipCity}, ${country(o.shipCountry)}`,
      );
      if (o.invoiceNumber) lines.push(`   ${x.invoiceNo}: ${o.invoiceNumber}`);
      if (o.trackingNumber) lines.push(`   ${x.trackingNo}: ${o.trackingNumber}`);
      lines.push(`   ${x.items}:`);
      o.items.forEach((it) => {
        lines.push(
          `     - ${it.productName}${it.variantName ? ` (${it.variantName})` : ""} x${it.quantity} — ${money(it.lineTotal)}`,
        );
      });
    });

    lines.push(section(x.favorites(user.favorites.length)));
    if (user.favorites.length === 0) {
      lines.push(x.noFavorites);
    }
    user.favorites.forEach((f) => {
      lines.push(`- ${f.product.name} (${f.product.slug}) — ${x.addedAt}: ${when(f.createdAt)}`);
    });

    lines.push(section(x.sessions(user.sessions.length)));
    if (user.sessions.length === 0) {
      lines.push(x.noSessions);
    }
    user.sessions.forEach((s) => {
      lines.push(
        `- IP: ${s.ipAddress ?? "—"} · ${x.device}: ${s.deviceLabel ?? "—"} · ${x.lastActive}: ${when(s.lastActive)} · ${x.openedAt}: ${when(s.createdAt)}`,
      );
    });

    const text = lines.join("\n");

    const filename = generateSafeFilename("txt");
    const path = buildStoragePath(`veri-disa-aktarim/${user.id}`, filename);

    const storage = await getStorage();

    // PRIVATE bucket — dosyanin kalici bir adresi YOKTUR.
    await storage.upload({
      path,
      body: Buffer.from(text, "utf8"),
      contentType: "text/plain; charset=utf-8",
      isPrivate: true,
    });

    const expiresAt = new Date(Date.now() + EXPORT_TTL_SECONDS * 1000);

    await prisma.dataExportRequest.create({
      data: {
        userId: user.id,
        status: "READY",
        fileKey: path,
        expiresAt,
      },
    });

    // Sureli ve imzali baglanti. Sure dolunca adres calismaz.
    const downloadUrl = await storage.signedUrl(path, EXPORT_TTL_SECONDS);

    await consumeStepUp(stepUp.sessionId);

    await logSecurityEvent({
      type: "PASSWORD_RESET_REQUESTED",
      userId: user.id,
      email: user.email,
      ipAddress: ip,
      userAgent,
      detail: "KVKK veri disa aktarimi olusturuldu",
    });

    return {
      status: "success",
      message: t.privacyMsg.exportReady,
      downloadUrl,
    };
  } catch (error) {
    console.error("[data-export] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}

// ============================================================
//  HESABIMI SIL — MADDE 15.2
// ============================================================

/**
 * Hesabi ANONIMLESTIRIR.
 *
 * FIZIKSEL SILME YAPILMAZ. Sebep: KVKK silme hakki ile
 * vergi mevzuatinin belge saklama yukumlulugu catisir.
 * Siparis ve fatura kayitlari yasal sure boyunca
 * korunmak ZORUNDADIR.
 *
 * Cozum: kisisel alanlar temizlenir, ticari kayit kalir.
 * Silinen: ad, e-posta, telefon, adresler, favoriler,
 *          oturumlar, token'lar, 2FA verisi.
 * Kalan:   siparis numarasi, tutarlar, fatura no, urun
 *          satirlari — kisiye BAGLANAMAZ hale gelir.
 */
export async function deleteAccountAction(
  _prev: KvkkState,
  formData: FormData,
): Promise<KvkkState> {
  const { t, href } = await getI18n();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  const session = await requireSession();

  let stepUp: { sessionId: string; userId: string };
  try {
    stepUp = await requireStepUp();
  } catch (error) {
    if (error instanceof StepUpRequiredError) {
      return { status: "error", message: error.message, needsStepUp: true };
    }
    throw error;
  }

  // Yanlislikla silmeyi onlemek icin acik onay. Ifade dile
  // gore degisir (t.privacy.confirmPhrase); form ayni sayfanin
  // dilinden gonderildigi icin istemci ve sunucu ayni ifadeyi
  // bekler.
  const confirmation = String(formData.get("confirmation") ?? "").trim();
  if (confirmation !== t.privacy.confirmPhrase) {
    return {
      status: "error",
      message: t.privacy.typeToConfirm(t.privacy.confirmPhrase),
    };
  }

  // Yonetici hesaplari bu yolla silinemez: sistemin
  // yonetimsiz kalmasini onler.
  if (session.user.role !== "USER") {
    return {
      status: "error",
      message: t.privacyMsg.adminCannotDelete,
    };
  }

  try {
    // Devam eden siparis varsa silme engellenir: kargo
    // adresi ve iletisim bilgisi olmadan siparis teslim
    // edilemez.
    const activeOrders = await prisma.order.count({
      where: {
        userId: session.user.id,
        status: {
          in: [
            "PENDING_PAYMENT",
            "PAID",
            "PREPARING",
            "SHIPPED",
            "CANCEL_REQUESTED",
            "REFUND_REQUESTED",
          ],
        },
      },
    });

    if (activeOrders > 0) {
      return {
        status: "error",
        message: t.privacyMsg.activeOrders(activeOrders),
      };
    }

    // Benzersizlik kisiti nedeniyle e-posta bos birakilamaz;
    // geri donusu olmayan rastgele bir deger atiyoruz.
    const anonId = randomBytes(12).toString("hex");

    // A-2 — Veri disa aktarim DOSYALARINI once fiziksel olarak sil.
    // Asagidaki transaction fileKey'i null'liyor; null olunca
    // cleanupOrphanedFiles bu dosyayi bir daha bulamaz ve
    // kullanicinin tum kisisel verisini iceren JSON diskte
    // kalici olarak kalirdi. Storage silme DB transaction'inin
    // DISINDA yapilir.
    try {
      const exportFiles = await prisma.dataExportRequest.findMany({
        where: { userId: session.user.id, fileKey: { not: null } },
        select: { fileKey: true },
      });
      if (exportFiles.length > 0) {
        const storage = await getStorage();
        for (const f of exportFiles) {
          if (f.fileKey) {
            await storage.delete(f.fileKey, true).catch(() => {
              // Dosya zaten yok veya silinemedi — kayit yine de
              // null'lanacak; cleanupOrphanedFiles fileKey'siz
              // dosyayi bulamaz ama en azindan erisim adresi kalmaz.
            });
          }
        }
      }
    } catch (storageError) {
      console.error("[delete-account] Export dosyalari silinemedi:", storageError);
      // Hesap silme yine de devam eder.
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: session.user.id },
        data: {
          email: `silinmis-${anonId}@anonim.local`,
          fullName: "Silinmis Kullanici",
          phone: "0000000000",
          // Sifre kullanilamaz hale getirilir. Gecerli bir
          // bcrypt bicimi degil; hicbir sifre eslesmez.
          passwordHash: `deleted-${anonId}`,
          emailVerified: null,
          twoFactorEnabled: false,
          twoFactorSecret: null,
          twoFactorBackupCodes: [],
          twoFactorLastUsedStep: null,
          marketingEmailConsent: false,
          marketingSmsConsent: false,
          isAnonymized: true,
          anonymizedAt: new Date(),
        },
      });

      // Adresler fiziksel olarak silinir: siparis adresi
      // zaten snapshot olarak Order icinde duruyor.
      await tx.address.deleteMany({ where: { userId: session.user.id } });

      await tx.favorite.deleteMany({ where: { userId: session.user.id } });
      await tx.backInStockAlert.deleteMany({
        where: { userId: session.user.id },
      });
      await tx.verificationToken.deleteMany({
        where: { userId: session.user.id },
      });
      await tx.emailChangeRequest.deleteMany({
        where: { userId: session.user.id },
      });
      await tx.cartItem.deleteMany({
        where: { cart: { userId: session.user.id } },
      });

      // Veri disa aktarim dosyalari da erisilemez olur.
      await tx.dataExportRequest.updateMany({
        where: { userId: session.user.id },
        data: { expiresAt: new Date(), fileKey: null },
      });
    });

    // MADDE 12 — Tum oturumlar kapatilir.
    await revokeAllUserSessions(session.user.id);

    await logSecurityEvent({
      type: "ACCOUNT_DELETED",
      userId: session.user.id,
      ipAddress: ip,
      userAgent,
      detail: "KVKK talebi ile hesap anonimlestirildi",
    });

    await clearSessionCookie();
  } catch (error) {
    console.error("[delete-account] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }

  redirect(`${href("/")}?hesap=silindi`);
}

// ============================================================
//  BILDIRIM TERCIHLERI — MADDE 7 (IYS)
// ============================================================

export async function updateConsentAction(
  _prev: KvkkState,
  formData: FormData,
): Promise<KvkkState> {
  const { t } = await getI18n();
  const session = await requireSession();
  const ip = await getClientIp();
  const userAgent = await getUserAgent();

  // Checkbox isaretli degilse form'da HIC gelmez.
  // Varsayilan KAPALI: IYS acik riza gerektirir, sessiz
  // onay kabul edilmez.
  const emailConsent = formData.get("marketingEmailConsent") === "on";
  const smsConsent = formData.get("marketingSmsConsent") === "on";

  try {
    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        marketingEmailConsent: emailConsent,
        marketingSmsConsent: smsConsent,
        // Riza tarihi kaydedilir: IYS denetiminde
        // "ne zaman onay alindi" sorusunun cevabi.
        consentUpdatedAt: new Date(),
      },
    });

    await logSecurityEvent({
      type: "PASSWORD_CHANGED",
      userId: session.user.id,
      ipAddress: ip,
      userAgent,
      detail: `Izin guncellendi — e-posta: ${emailConsent}, sms: ${smsConsent}`,
    });

    return { status: "success", message: t.privacyMsg.preferencesSaved };
  } catch (error) {
    console.error("[update-consent] Hata:", error);
    return { status: "error", message: t.errors.generic };
  }
}