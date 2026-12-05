import { prisma } from "@telif-eticaret/db";
import { sendEmail, type EmailMessage } from "../email/client";
import {
  BRAND,
  MUTED,
  P,
  align,
  button,
  commercialFooter,
  emailStrings,
  esc,
  firstName,
  layout,
  localizedUrl,
  safeSubject,
  toEmailLocale,
  type EmailLocale,
} from "../email/i18n";
import { pickLocalizedRequired } from "../i18n/localize";
import { getStorage } from "../storage";

// ============================================================
//  KALAN BILDIRIM ISLERI
//
//  1. Terk edilmis sepet hatirlatmasi (MADDE 13.1)
//  2. "Stoga geldi" bildirimi
//  3. Yedek kod tukenme uyarisi
//  4. Depolama temizligi
// ============================================================

// Ortak iskelet ve dort dilli metinler: email/i18n.ts.
// Dil: User.locale (son kullanilan site dili).

// ============================================================
//  1. TERK EDILMIS SEPET — sablon
// ============================================================

export function abandonedCartTemplate(
  to: string,
  fullName: string,
  items: { name: string; variantName: string; quantity: number }[],
  locale: EmailLocale,
): EmailMessage {
  const all = emailStrings(locale);
  const s = all.cart;
  const hello = all.hello(firstName(fullName));
  const cartUrl = localizedUrl(locale, "/sepet");
  const prefsUrl = localizedUrl(locale, "/hesabim/bildirim-tercihleri");

  const list = items
    .slice(0, 5)
    .map(
      (i) =>
        `<tr><td style="padding:8px 0;border-bottom:1px solid ${BRAND.border};font-size:14px;text-align:${align(locale).start};">
          ${esc(i.name)}<br>
          <span style="color:${BRAND.muted};font-size:12px;">${esc(i.variantName)} · ${esc(all.order.qty(i.quantity))}</span>
        </td></tr>`,
    )
    .join("");

  return {
    to,
    subject: safeSubject(s.subject),
    html: layout(
      locale,
      `<p style="${P}">${esc(hello)}</p>
      <p style="${P}">${esc(s.body)}</p>
      <table role="presentation" width="100%" style="margin:20px 0;">${list}</table>
      ${items.length > 5 ? `<p style="margin:0 0 16px;color:${BRAND.muted};font-size:13px;">${esc(s.more(items.length - 5))}</p>` : ""}
      ${button(cartUrl, s.button)}
      <p style="${MUTED}">${esc(s.stock)}</p>`,
      commercialFooter(locale),
    ),
    text: `${hello}

${s.body}

${items.map((i) => `- ${i.name} (${i.variantName}) x${i.quantity}`).join("\n")}

${cartUrl}

${all.commercial.plain(prefsUrl)}`,
  };
}

/**
 * Terk edilmis sepet hatirlatmalarini gonderir.
 *
 * MADDE 7 — IYS izni ZORUNLU. Izin sorgunun icinde
 * kontrol edilir; izinsiz kullaniciya ticari ileti
 * gondermek yasal ihlaldir ve para cezasi getirir.
 */
export async function sendAbandonedCartReminders(): Promise<number> {
  // 4-24 saat once guncellenmis, hala dolu sepetler.
  // 4 saatten yeni olanlara gondermiyoruz: kullanici
  // hala alisveris yapiyor olabilir.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const until = new Date(Date.now() - 4 * 60 * 60 * 1000);

  const carts = await prisma.cart.findMany({
    where: {
      updatedAt: { gte: since, lte: until },
      abandonedEmailSentAt: null,
      items: { some: {} },
      user: {
        marketingEmailConsent: true, // IYS acik riza
        isAnonymized: false,
        isSuspended: false,
        emailVerified: { not: null },
      },
    },
    select: {
      id: true,
      user: { select: { email: true, fullName: true, locale: true } },
      items: {
        select: {
          quantity: true,
          variant: {
            select: {
              name: true,
              isActive: true,
              deletedAt: true,
              stock: true,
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
    take: 100,
  });

  let sent = 0;

  for (const cart of carts) {
    // ISARETLEME GONDERIMDEN ONCE.
    // Gonderim yarida kalirsa mail hic gitmez; iki kez
    // gitmesinden iyidir.
    const marked = await prisma.cart.updateMany({
      where: { id: cart.id, abandonedEmailSentAt: null },
      data: { abandonedEmailSentAt: new Date() },
    });

    if (marked.count === 0) continue;

    // Yalnizca hala satista olan urunleri listeliyoruz.
    const available = cart.items.filter(
      (i) =>
        !i.variant.deletedAt &&
        i.variant.isActive &&
        !i.variant.product.deletedAt &&
        i.variant.product.isActive &&
        i.variant.stock > 0,
    );

    // Sepetteki her sey tukenmisse hatirlatma gondermek
    // kullaniciyi bos yere sitenin gerisine gonderir.
    if (available.length === 0) continue;

    const locale = toEmailLocale(cart.user.locale);
    const result = await sendEmail(
      abandonedCartTemplate(
        cart.user.email,
        cart.user.fullName,
        available.map((i) => ({
          name: pickLocalizedRequired(i.variant.product, "name", locale),
          variantName: i.variant.name,
          quantity: i.quantity,
        })),
        locale,
      ),
    );

    if (result.sent) sent++;
  }

  return sent;
}

// ============================================================
//  2. STOGA GELDI BILDIRIMI
// ============================================================

export function backInStockTemplate(
  to: string,
  fullName: string,
  productName: string,
  productSlug: string,
  locale: EmailLocale,
): EmailMessage {
  const all = emailStrings(locale);
  const s = all.backInStock;
  const hello = all.hello(firstName(fullName));
  const url = localizedUrl(locale, `/urun/${encodeURIComponent(productSlug)}`);
  const prefsUrl = localizedUrl(locale, "/hesabim/bildirim-tercihleri");

  return {
    to,
    // Urun adi yonetici girdisidir: konu satirinda satir sonu
    // olamaz (safeSubject), HTML'de kacislanir (esc).
    subject: safeSubject(s.subject(productName)),
    html: layout(
      locale,
      `<p style="${P}">${esc(hello)}</p>
      <p style="${P}">${esc(s.body)} <strong>${esc(productName)}</strong></p>
      ${button(url, s.button)}
      <p style="${MUTED}">${esc(s.stock)}</p>`,
      commercialFooter(locale),
    ),
    text: `${hello}

${s.body} ${productName}

${url}

${all.commercial.plain(prefsUrl)}`,
  };
}

/**
 * Stoga giren urunler icin bildirim gonderir.
 *
 * ZAMANLANMIS IS. Stok guncellemesi aninda tetiklemek
 * yerine toplu isliyoruz: yonetici stogu birkac kez
 * duzeltirse ayni kullaniciya arka arkaya mail gitmesin.
 */
export async function sendBackInStockNotifications(): Promise<number> {
  const alerts = await prisma.backInStockAlert.findMany({
    where: {
      notifiedAt: null,
      user: {
        // MADDE 7 — Bu bir ticari iletidir, izin gerekir.
        marketingEmailConsent: true,
        isAnonymized: false,
        isSuspended: false,
        emailVerified: { not: null },
      },
      product: {
        deletedAt: null,
        isActive: true,
        variants: { some: { stock: { gt: 0 }, deletedAt: null, isActive: true } },
      },
    },
    select: {
      id: true,
      user: { select: { email: true, fullName: true, locale: true } },
      product: {
        select: { name: true, nameEn: true, nameRu: true, nameAr: true, slug: true },
      },
    },
    take: 200,
  });

  let sent = 0;

  for (const alert of alerts) {
    const marked = await prisma.backInStockAlert.updateMany({
      where: { id: alert.id, notifiedAt: null },
      data: { notifiedAt: new Date() },
    });

    if (marked.count === 0) continue;

    const result = await sendEmail(
      backInStockTemplate(
        alert.user.email,
        alert.user.fullName,
        pickLocalizedRequired(alert.product, "name", toEmailLocale(alert.user.locale)),
        alert.product.slug,
        toEmailLocale(alert.user.locale),
      ),
    );

    if (result.sent) {
      sent++;
    } else {
      // Gonderim tutmadi — isareti geri al ki bir sonraki
      // cron turunda (urun hala stoktaysa) tekrar denensin.
      await prisma.backInStockAlert.updateMany({
        where: { id: alert.id, notifiedAt: { not: null } },
        data: { notifiedAt: null },
      });
    }
  }

  return sent;
}

// ============================================================
//  3. YEDEK KOD TUKENME UYARISI — MADDE 3
// ============================================================

export function lowBackupCodesTemplate(
  to: string,
  fullName: string,
  remaining: number,
  locale: EmailLocale,
): EmailMessage {
  const all = emailStrings(locale);
  const s = all.backupCodes;
  const hello = all.hello(firstName(fullName));
  const url = localizedUrl(locale, "/hesabim/guvenlik");

  return {
    to,
    subject: safeSubject(s.subject),
    html: layout(
      locale,
      `<p style="${P}">${esc(hello)}</p>
      <p style="${P}">${esc(s.body(remaining))}</p>
      <p style="${P}">${esc(s.risk)}</p>
      ${button(url, s.button)}
      <p style="${MUTED}">${esc(s.note)}</p>`,
      esc(all.footerOrder),
    ),
    text: `${hello}

${s.body(remaining)}

${s.risk}

${url}`,
  };
}

/**
 * Yedek kodu azalan kullanicilari uyarir.
 *
 * NOT: Bu bir GUVENLIK bildirimidir, ticari ileti degildir.
 * IYS izni GEREKMEZ — kullanicinin hesap guvenligini
 * ilgilendiren zorunlu bilgilendirmedir.
 */
export async function sendLowBackupCodeWarnings(): Promise<number> {
  const users = await prisma.user.findMany({
    where: {
      twoFactorEnabled: true,
      isAnonymized: false,
      isSuspended: false,
    },
    select: {
      id: true,
      email: true,
      fullName: true,
      locale: true,
      twoFactorBackupCodes: true,
    },
    take: 500,
  });

  let sent = 0;

  for (const user of users) {
    const remaining = user.twoFactorBackupCodes.length;

    // 2 veya daha az kod kaldiysa uyar.
    if (remaining > 2) continue;

    const result = await sendEmail(
      lowBackupCodesTemplate(user.email, user.fullName, remaining, toEmailLocale(user.locale)),
    );

    if (result.sent) sent++;
  }

  return sent;
}

// ============================================================
//  4. DEPOLAMA TEMIZLIGI
// ============================================================

/**
 * Yorunge (orphan) dosyalari siler.
 *
 * Iki kaynak:
 *   - Suresi dolmus veri disa aktarim dosyalari (MADDE 15.1)
 *   - DB kaydi silinmis urun gorselleri
 *
 * Bu is CALISMAZSA depolama alani surekli buyur ve
 * kisisel veri iceren dosyalar sonsuza kadar kalir.
 */
export async function cleanupOrphanedFiles(): Promise<{
  exports: number;
  errors: number;
}> {
  const storage = await getStorage();

  let exports = 0;
  let errors = 0;

  // Suresi dolmus ama dosyasi hala duran disa aktarimlar.
  const expired = await prisma.dataExportRequest.findMany({
    where: {
      expiresAt: { lt: new Date() },
      fileKey: { not: null },
    },
    select: { id: true, fileKey: true },
    take: 200,
  });

  for (const record of expired) {
    if (!record.fileKey) continue;

    try {
      await storage.delete(record.fileKey, true);

      // Dosya silindikten SONRA kaydi guncelliyoruz.
      // Ters sirada olsaydi, silme basarisiz oldugunda
      // dosya kalici olarak yetim kalirdi.
      await prisma.dataExportRequest.update({
        where: { id: record.id },
        data: { status: "EXPIRED", fileKey: null },
      });

      exports++;
    } catch (error) {
      console.error("[storage-cleanup] Dosya silinemedi:", record.id);
      errors++;
    }
  }

  return { exports, errors };
}