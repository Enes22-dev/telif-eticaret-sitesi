import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getMyOrder } from "../actions";
import { StatusBadge } from "../../page";
import { OrderRequestForm } from "./request-form";
import { getI18n } from "@/i18n/server";
import { countryName } from "@/lib/country-codes";

// ============================================================
//  SIPARIS DETAY
//
//  MADDE 1.3 — getMyOrder sorgusu userId ile filtreleniyor.
//  Siparis numarasi tahmin edilemez olsa bile sahiplik
//  kontrolu ASIL guvencedir.
//
//  MADDE 25 — Odeme kaydindan yalnizca kart markasi ve
//  son 4 hane geliyor. providerPaymentId, idempotencyKey
//  ve failureReason musteriye GITMEZ.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.account.orderDetail,
    robots: { index: false, follow: false },
  };
}

function formatDate(value: Date | string, intl: string): string {
  return new Date(value).toLocaleDateString(intl, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function SiparisDetayPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const [{ orderNumber }, { t, href, intl }] = await Promise.all([params, getI18n()]);

  const order = await getMyOrder(orderNumber);
  if (!order) notFound();

  const payment = order.payments[0] ?? null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href={href("/hesabim/siparislerim")} className="link-muted">
          <span aria-hidden="true" className="dir-arrow">←</span> {t.account.nav.orders}
        </Link>

        <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="c-section-title">{order.orderNumber}</h1>
            <p className="mt-2 text-sm" style={{ color: "var(--c-muted)" }}>
              {formatDate(order.createdAt, intl)}
            </p>
          </div>

          <StatusBadge label={order.statusLabel} status={order.status} />
        </div>
      </div>

      {/* ====================================================
          ZAMAN CIZELGESI
          ==================================================== */}
      <section className="a-card" aria-labelledby="zaman">
        <h2 id="zaman" className="c-footer__title">
          {t.account.orderStatus}
        </h2>

        <ol className="mt-5 flex flex-col gap-4">
          {order.timeline.map((step, i) => (
            <li key={i} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span
                  className="mt-0.5 flex h-4 w-4 flex-none items-center justify-center rounded-full"
                  style={{ background: "var(--c-accent)" }}
                  aria-hidden="true"
                />
                {i < order.timeline.length - 1 && (
                  <span
                    className="mt-1 w-px flex-1"
                    style={{
                      background: "var(--c-accent)",
                      minHeight: "1.25rem",
                    }}
                    aria-hidden="true"
                  />
                )}
              </div>

              <div className="pb-1">
                <p className="text-sm" style={{ color: "var(--c-ink)" }}>
                  {step.label}
                </p>
                <p className="mt-0.5 text-xs" style={{ color: "var(--c-muted)" }}>
                  {formatDate(step.date, intl)}
                </p>
              </div>
            </li>
          ))}
        </ol>

        {order.trackingNumber && (
          <div
            className="mt-5 rounded-[3px] border p-4"
            style={{ borderColor: "var(--c-line)" }}
          >
            <p className="field__label">{t.cart.shipping}</p>
            <p className="mt-1 text-sm" style={{ color: "var(--c-ink)" }}>
              {order.shippingCarrier}
            </p>
            <p
              className="mt-1 font-mono text-sm tracking-wide"
              style={{ color: "var(--c-muted)" }}
            >
              {order.trackingNumber}
            </p>
          </div>
        )}

        {order.cancelReason && (
          <p
            className="mt-4 text-xs leading-relaxed"
            style={{ color: "var(--c-muted)" }}
          >
            {order.cancelReason}
          </p>
        )}
      </section>

      {/* ====================================================
          URUNLER
          ==================================================== */}
      <section className="a-card" aria-labelledby="urunler">
        <h2 id="urunler" className="c-footer__title">
          {t.collection.products}
        </h2>

        <ul className="mt-4 flex flex-col gap-3">
          {order.items.map((item) => (
            <li key={item.id} className="flex gap-3 text-sm">
              <span
                className="flex h-6 w-6 flex-none items-center justify-center rounded-full text-[0.625rem]"
                style={{ background: "var(--c-bg)", color: "var(--c-muted)" }}
              >
                {item.quantity}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block" style={{ color: "var(--c-ink)" }}>
                  {item.productName}
                </span>
                <span className="text-xs" style={{ color: "var(--c-muted)" }}>
                  {item.variantName} · ₺{item.unitPrice}
                </span>
              </span>

              <span className="flex-none" style={{ color: "var(--c-ink)" }}>
                ₺{item.lineTotal}
              </span>
            </li>
          ))}
        </ul>

        <div
          className="my-4 h-px w-full"
          style={{ background: "var(--c-line)" }}
        />

        <dl className="flex flex-col gap-2 text-sm">
          <Row label={t.cart.subtotal} value={`₺${order.subtotal}`} />

          {Number(order.discountTotal) > 0 && (
            <Row
              label={`${t.cart.discount}${order.couponCode ? ` (${order.couponCode})` : ""}`}
              value={`−₺${order.discountTotal}`}
              accent
            />
          )}

          <Row
            label={t.cart.shipping}
            value={
              Number(order.shippingFee) === 0
                ? t.cart.free
                : `₺${order.shippingFee}`
            }
          />
        </dl>

        <div
          className="my-4 h-px w-full"
          style={{ background: "var(--c-line)" }}
        />

        <div className="flex items-baseline justify-between">
          <span className="text-sm" style={{ color: "var(--c-muted)" }}>
            {t.cart.total}
          </span>
          <span
            className="text-lg font-medium"
            style={{ color: "var(--c-ink)" }}
          >
            ₺{order.grandTotal}
          </span>
        </div>
      </section>

      {/* ====================================================
          TESLIMAT VE ODEME
          ==================================================== */}
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="a-card" aria-labelledby="teslimat">
          <h2 id="teslimat" className="c-footer__title">
            {t.checkout.deliveryAddress}
          </h2>
          <p
            className="mt-3 text-sm leading-relaxed"
            style={{ color: "var(--c-muted)" }}
          >
            {order.shipFullName} · {order.shipPhone}
            <br />
            {order.shipFullAddress}
            <br />
            {order.shipNeighborhood ? `${order.shipNeighborhood}, ` : ""}
            {order.shipDistrict} / {order.shipCity}
            {order.shipCountry !== "TR" && ` · ${countryName(order.shipCountry, intl)}`}
          </p>
        </section>

        <section className="a-card" aria-labelledby="odeme">
          <h2 id="odeme" className="c-footer__title">
            {t.account.payment}
          </h2>

          <p className="mt-3 text-sm" style={{ color: "var(--c-muted)" }}>
            {order.paymentMethod === "CARD" ? t.checkout.creditCard : t.checkout.bankTransfer}
          </p>

          {payment?.lastFourDigits && (
            <p className="mt-1 text-sm" style={{ color: "var(--c-ink)" }}>
              {payment.cardAssociation} •••• {payment.lastFourDigits}
              {payment.installment && payment.installment > 1 && (
                <span style={{ color: "var(--c-muted)" }}>
                  {" "}
                  · {t.checkout.installments(payment.installment)}
                </span>
              )}
            </p>
          )}

          {order.invoiceNumber && (
            <>
              <p className="field__label mt-4">{t.account.invoice}</p>
              {order.invoiceUrl ? (
                <a
                  href={order.invoiceUrl}
                  className="link-gold mt-1 inline-block"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {order.invoiceNumber} — {t.account.download}
                </a>
              ) : (
                <p className="mt-1 text-sm" style={{ color: "var(--c-ink)" }}>
                  {order.invoiceNumber}
                </p>
              )}
            </>
          )}
        </section>
      </div>

      {/* ====================================================
          IPTAL / IADE TALEBI
          ==================================================== */}
      {(order.canCancel || order.canRequestRefund) && (
        <OrderRequestForm
          orderId={order.id}
          kind={order.canCancel ? "cancel" : "refund"}
        />
      )}
    </div>
  );
}

function Row({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <dt style={{ color: "var(--c-muted)" }}>{label}</dt>
      <dd style={{ color: accent ? "var(--c-accent)" : "var(--c-ink)" }}>
        {value}
      </dd>
    </div>
  );
}