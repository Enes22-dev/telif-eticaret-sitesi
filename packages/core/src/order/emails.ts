import { prisma } from "@telif-eticaret/db";
import type { OrderStatus } from "@telif-eticaret/db";
import { sendEmail, type EmailMessage } from "../email/client";
import {
  BRAND,
  MUTED,
  P,
  align,
  button,
  emailStrings,
  esc,
  firstName,
  layout,
  localizedUrl,
  money,
  safeSubject,
  toEmailLocale,
  type EmailLocale,
} from "../email/i18n";
import { STATUS_LABELS, shouldEmailOnStatus } from "./status";
import { ORDER_ITEM_TRANSLATION_SELECT, localizeOrderItemNames } from "./item-names";

// ============================================================
//  SIPARIS E-POSTALARI — MADDE 6.4
//
//  Olay tabanli (event-driven) gonderim. Durum degistiginde
//  OrderEvent kaydi olusur; bu modul o kaydi isleyip mail atar
//  ve emailSentAt alanini isaretler.
//
//  DIL: Order.locale — siparisin verildigi site dili. Yonetici
//  durumu Turkce panelden degistirse de musteri kendi dilinde
//  bildirim alir (bkz. email/i18n.ts).
//
//  IDEMPOTENCY: emailSentAt dolu olan olay icin tekrar mail
//  GITMEZ. Ayni bildirimi iki kez almak musteri guvenini
//  sarsar ve gonderim kotasini tuketir.
// ============================================================

export type OrderEmailData = {
  orderNumber: string;
  customerName: string;
  email: string;
  grandTotal: string;
  items: { productName: string; variantName: string; quantity: number; lineTotal: string }[];
  shippingCarrier?: string | null;
  trackingNumber?: string | null;
  cancelReason?: string | null;
};

function itemTable(locale: EmailLocale, items: OrderEmailData["items"]): string {
  const s = emailStrings(locale).order;
  const a = align(locale);
  const rows = items
    .map(
      (i) => `<tr>
        <td style="padding:8px 0;border-bottom:1px solid ${BRAND.border};font-size:14px;text-align:${a.start};">
          ${esc(i.productName)}<br>
          <span style="color:${BRAND.muted};font-size:12px;">${esc(i.variantName)} · ${esc(s.qty(i.quantity))}</span>
        </td>
        <td style="padding:8px 0;border-bottom:1px solid ${BRAND.border};text-align:${a.end};font-size:14px;white-space:nowrap;">
          ${esc(money(locale, i.lineTotal))}
        </td>
      </tr>`,
    )
    .join("");

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0;">${rows}</table>`;
}

function itemText(locale: EmailLocale, items: OrderEmailData["items"]): string {
  return items
    .map((i) => `- ${i.productName} (${i.variantName}) x${i.quantity} — ${money(locale, i.lineTotal)}`)
    .join("\n");
}

// ============================================================
//  DURUM BAZLI SABLONLAR
// ============================================================

export function buildOrderStatusTemplate(
  status: OrderStatus,
  d: OrderEmailData,
  locale: EmailLocale,
): EmailMessage | null {
  const all = emailStrings(locale);
  const s = all.order;
  const hello = all.hello(firstName(d.customerName));
  const orderUrl = localizedUrl(
    locale,
    `/hesabim/siparislerim/${encodeURIComponent(d.orderNumber)}`,
  );
  const no = d.orderNumber;
  const view = button(orderUrl, s.view);
  const wrap = (inner: string) =>
    layout(locale, `<p style="${P}">${esc(hello)}</p>${inner}`, esc(all.footerOrder));

  switch (status) {
    case "PAID":
      return {
        to: d.email,
        subject: safeSubject(s.paid.subject(no)),
        html: wrap(`
          <p style="${P}">${esc(s.paid.body)}</p>
          <p style="margin:0 0 4px;color:${BRAND.muted};font-size:13px;">${esc(s.number)}</p>
          <p dir="ltr" style="margin:0 0 16px;font-size:18px;letter-spacing:1px;">${esc(no)}</p>
          ${itemTable(locale, d.items)}
          <p style="margin:0;text-align:${align(locale).end};font-size:16px;"><strong>${esc(s.total)}: ${esc(money(locale, d.grandTotal))}</strong></p>
          ${view}
        `),
        text: `${hello}

${s.paid.body}

${s.number}: ${no}

${itemText(locale, d.items)}

${s.total}: ${money(locale, d.grandTotal)}

${orderUrl}`,
      };

    case "PREPARING":
      return {
        to: d.email,
        subject: safeSubject(s.preparing.subject(no)),
        html: wrap(`<p style="${P}">${esc(s.preparing.body(no))}</p>${view}`),
        text: `${hello}

${s.preparing.body(no)}

${orderUrl}`,
      };

    case "SHIPPED":
      return {
        to: d.email,
        subject: safeSubject(s.shipped.subject(no)),
        html: wrap(`
          <p style="${P}">${esc(s.shipped.body(no))}</p>
          <table role="presentation" width="100%" style="margin:20px 0;background:#faf9f6;border:1px solid ${BRAND.border};">
            <tr><td style="padding:16px;text-align:${align(locale).start};">
              <p style="margin:0 0 4px;color:${BRAND.muted};font-size:13px;">${esc(s.shipped.carrier)}</p>
              <p style="margin:0 0 12px;font-size:15px;">${esc(d.shippingCarrier ?? "-")}</p>
              <p style="margin:0 0 4px;color:${BRAND.muted};font-size:13px;">${esc(s.shipped.tracking)}</p>
              <p dir="ltr" style="margin:0;font-size:16px;letter-spacing:1px;">${esc(d.trackingNumber ?? "-")}</p>
            </td></tr>
          </table>
          ${view}
        `),
        text: `${hello}

${s.shipped.body(no)}

${s.shipped.carrier}: ${d.shippingCarrier ?? "-"}
${s.shipped.tracking}: ${d.trackingNumber ?? "-"}

${orderUrl}`,
      };

    case "DELIVERED":
      return {
        to: d.email,
        subject: safeSubject(s.delivered.subject(no)),
        html: wrap(`
          <p style="${P}">${esc(s.delivered.body(no))}</p>
          <p style="${MUTED}">${esc(s.delivered.issue)}</p>
          ${view}
        `),
        text: `${hello}

${s.delivered.body(no)}

${orderUrl}`,
      };

    case "CANCELLED":
      // Iptal sebebi yonetici tarafindan Turkce yazilir; oldugu
      // gibi (kacislanarak) gosterilir.
      return {
        to: d.email,
        subject: safeSubject(s.cancelled.subject(no)),
        html: wrap(`
          <p style="${P}">${esc(s.cancelled.body(no))}</p>
          ${d.cancelReason ? `<p style="margin:0 0 16px;color:${BRAND.muted};font-size:14px;">${esc(s.cancelled.reason)}: ${esc(d.cancelReason)}</p>` : ""}
          <p style="${MUTED}">${esc(s.cancelled.refund)}</p>
        `),
        text: `${hello}

${s.cancelled.body(no)}
${d.cancelReason ? `${s.cancelled.reason}: ${d.cancelReason}` : ""}

${s.cancelled.refund}`,
      };

    case "REFUNDED":
      return {
        to: d.email,
        subject: safeSubject(s.refunded.subject(no)),
        html: wrap(`
          <p style="${P}">${esc(s.refunded.body(no))}</p>
          <p style="${P}">${esc(s.refunded.amount)}: <strong>${esc(money(locale, d.grandTotal))}</strong></p>
          <p style="${MUTED}">${esc(s.refunded.timing)}</p>
        `),
        text: `${hello}

${s.refunded.body(no)}
${s.refunded.amount}: ${money(locale, d.grandTotal)}

${s.refunded.timing}`,
      };

    default:
      return null;
  }
}

// ============================================================
//  OTOMATIK GONDERIM
// ============================================================

/**
 * Bir OrderEvent icin bildirim gonderir.
 *
 * IDEMPOTENCY: emailSentAt kosullu guncelleme ile isaretlenir.
 * Iki es zamanli cagri gelirse yalnizca biri mail gonderir —
 * "once oku, sonra yaz" deseni ikisine de izin verirdi.
 *
 * Isaretleme GONDERIMDEN ONCE yapilir. Boylece gonderim
 * yarida kalirsa bile tekrar denenmez. Tercih bilincli:
 * musteriye ayni maili iki kez gondermektense hic
 * gondermemek daha az zarar verir; eksik bildirim
 * siparis sayfasindan gorulebilir.
 */
export async function sendOrderStatusEmail(eventId: string): Promise<boolean> {
  const event = await prisma.orderEvent.findUnique({
    where: { id: eventId },
    select: {
      id: true,
      toStatus: true,
      emailSentAt: true,
      order: {
        select: {
          orderNumber: true,
          locale: true,
          grandTotal: true,
          shippingCarrier: true,
          trackingNumber: true,
          cancelReason: true,
          user: {
            select: { fullName: true, email: true, isAnonymized: true },
          },
          items: {
            select: {
              productName: true,
              variantName: true,
              quantity: true,
              lineTotal: true,
              ...ORDER_ITEM_TRANSLATION_SELECT,
            },
          },
        },
      },
    },
  });

  if (!event || event.emailSentAt) return false;
  if (!shouldEmailOnStatus(event.toStatus)) return false;

  // Anonimlestirilmis hesaba mail gonderilmez (MADDE 15.2).
  if (event.order.user.isAnonymized) return false;

  // ATOMIK ISARETLEME.
  const marked = await prisma.orderEvent.updateMany({
    where: { id: eventId, emailSentAt: null },
    data: { emailSentAt: new Date() },
  });

  if (marked.count === 0) return false; // baskasi gonderdi

  const template = buildOrderStatusTemplate(
    event.toStatus,
    {
      orderNumber: event.order.orderNumber,
      customerName: event.order.user.fullName,
      email: event.order.user.email,
      grandTotal: event.order.grandTotal.toFixed(2),
      items: event.order.items.map((raw) => {
        const i = localizeOrderItemNames(raw, event.order.locale);
        return {
          productName: i.productName,
          variantName: i.variantName,
          quantity: i.quantity,
          lineTotal: i.lineTotal.toFixed(2),
        };
      }),
      shippingCarrier: event.order.shippingCarrier,
      trackingNumber: event.order.trackingNumber,
      cancelReason: event.order.cancelReason,
    },
    toEmailLocale(event.order.locale),
  );

  if (!template) return false;

  // critical=false: mail gitmese de siparis durumu gecerlidir.
  const result = await sendEmail(template);

  if (!result.sent) {
    // GONDERIM BASARISIZ — isareti GERI AL.
    // emailSentAt yukarida "kimse ayni anda gondermesin" diye
    // pesin isaretlendi. Gonderim tutmadiysa null'a cekiyoruz;
    // aksi halde processPendingOrderEmails bu olayi "gonderilmis"
    // sanip bir daha denemez ve musteri mailini hic almaz.
    await prisma.orderEvent.updateMany({
      where: { id: eventId, emailSentAt: { not: null } },
      data: { emailSentAt: null },
    });
  }

  return result.sent;
}

/**
 * Bekleyen bildirimleri toplu isler.
 *
 * ZAMANLANMIS IS olarak calistirilir. Durum degisirken
 * dogrudan gonderim yapilmadiysa (ornegin SMTP gecici olarak
 * erisilemezse) bu is acigi kapatir.
 */
export async function processPendingOrderEmails(): Promise<number> {
  const pending = await prisma.orderEvent.findMany({
    where: {
      emailSentAt: null,
      toStatus: { in: ["PAID", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"] },
      // Cok eski olaylar icin mail gondermeyiz: musteriye
      // gunler sonra "siparisiniz hazirlaniyor" demek
      // kafa karistirir.
      createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
    select: { id: true },
    take: 100,
    orderBy: { createdAt: "asc" },
  });

  let sent = 0;

  for (const event of pending) {
    const ok = await sendOrderStatusEmail(event.id);
    if (ok) sent++;
  }

  return sent;
}

export { STATUS_LABELS };
