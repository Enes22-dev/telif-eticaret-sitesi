import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession, getPublicSettings } from "@telif-eticaret/core";
import { getMyOrder } from "@/app/[lang]/hesabim/siparislerim/actions";
import { HouseHeader } from "@/components/shop/house-header";
import { CopyButton } from "@/components/shop/copy-button";
import { getI18n } from "@/i18n/server";
import { countryName } from "@/lib/country-codes";

// KİŞİSEL VERİ — ASLA önbelleğe alınmaz (force-dynamic)
export const dynamic = "force-dynamic";

// ============================================================
//  SIPARIS ONAY SAYFASI
//
//  MADDE 1.3 (IDOR) — getMyOrder sorgusu userId ile
//  filtreleniyor. Siparis numarasi tahmin edilemez olsa
//  bile sahiplik kontrolu ASIL guvencedir; numara bir
//  fis fotografindan da ogrenilebilir.
//
//  DURUM URL'DEN OKUNMAZ. "?durum=basarili" gibi bir
//  parametreye guvenip basari ekrani gostermek, adresi
//  elle yazan birine odenmemis siparisi "onaylandi"
//  gostermek olurdu. Durum yalnizca veritabanindan gelir.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.order.title,
    robots: { index: false, follow: false },
  };
}

export default async function SiparisPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = await params;

  const [session, { t, href, intl }] = await Promise.all([getSession(), getI18n()]);
  const o = t.order;
  if (!session) redirect(`${href("/giris")}?donus=${href(`/siparis/${orderNumber}`)}`);

  const order = await getMyOrder(orderNumber);
  if (!order) notFound();

  const settings = await getPublicSettings();

  const isBankTransfer = order.paymentMethod === "BANK_TRANSFER";
  const awaitingPayment = order.status === "PENDING_PAYMENT";

  return (
    <div className="theme theme-house relative">
      {/*
        Arka plan gorseli — TUM SAYFAYI kaplar, header dahil.
        fixed: <main> icine hapsolmaz, viewport'a gore
        konumlanir.
      */}
      <div
        className="fixed inset-0 -z-10 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/background/background.png')" }}
        aria-hidden="true"
      />

      <HouseHeader isAuthenticated />

      <main className="mx-auto max-w-152 px-4 py-10 sm:px-6 sm:py-16">
        {/* ==================================================
            BASLIK
            ================================================== */}
        <div className="text-center">
          <div
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full"
            style={{
              background: awaitingPayment
                ? "color-mix(in srgb, var(--c-gold) 16%, transparent)"
                : "color-mix(in srgb, var(--c-accent) 16%, transparent)",
            }}
          >
            {awaitingPayment ? (
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--c-gold)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3 2" />
              </svg>
            ) : (
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="var(--c-accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            )}
          </div>

          <h1
            className="font-display mt-6"
            style={{
              fontSize: "1.75rem",
              fontWeight: 400,
              color: "var(--c-ink)",
            }}
          >
            {awaitingPayment ? t.checkout.orderCreated : o.received}
          </h1>

          <p
            className="mt-3 text-sm leading-relaxed"
            style={{ color: "var(--c-muted)" }}
          >
            {awaitingPayment
              ? o.awaitingPaymentNotice
              : o.preparingNotice}
          </p>
        </div>

        {/* ==================================================
            SIPARIS NUMARASI
            ================================================== */}
        <div
          className="mt-8 rounded-sm border p-5 text-center"
          style={{
            borderColor: "var(--c-line)",
            background: "var(--c-surface)",
          }}
        >
          <p className="field__label">{t.checkout.orderNumber}</p>

          <div className="mt-2 flex items-center justify-center gap-3">
            <span
              className="text-xl tracking-[0.14em] sm:text-2xl"
              style={{ color: "var(--c-accent)" }}
            >
              {order.orderNumber}
            </span>
            <CopyButton
              value={order.orderNumber}
              label={o.copyOrderNumber}
            />
          </div>
        </div>

        {/* ==================================================
            HAVALE BILGILERI
            ================================================== */}
        {isBankTransfer && awaitingPayment && settings.BANK_IBAN && (
          <div
            className="mt-4 rounded-sm border p-5"
            style={{
              borderColor: "color-mix(in srgb, var(--c-gold) 40%, transparent)",
              background: "color-mix(in srgb, var(--c-gold) 7%, transparent)",
            }}
          >
            <p className="c-footer__title">{o.transferDetails}</p>

            {settings.BANK_ACCOUNT_NAME && (
              <>
                <p className="field__label mt-4">{t.checkout.accountHolder}</p>
                <p className="mt-1 text-sm" style={{ color: "var(--c-ink)" }}>
                  {settings.BANK_ACCOUNT_NAME}
                </p>
              </>
            )}

            <p className="field__label mt-4">IBAN</p>
            <div className="mt-1 flex items-center gap-3">
              <span
                className="font-mono text-sm tracking-wide"
                style={{ color: "var(--c-ink)" }}
              >
                {settings.BANK_IBAN}
              </span>
              <CopyButton value={settings.BANK_IBAN} label={o.copyIban} />
            </div>

            <p
              className="mt-5 text-xs leading-relaxed"
              style={{ color: "var(--c-muted)" }}
            >
              {t.checkout.referenceBefore}<strong>{order.orderNumber}</strong>{t.checkout.referenceAfter}{" "}
              {o.transferCheckNotice}
            </p>
          </div>
        )}

        {/* ==================================================
            SIPARIS OZETI
            ================================================== */}
        <div
          className="mt-4 rounded-sm border p-5"
          style={{
            borderColor: "var(--c-line)",
            background: "var(--c-surface)",
          }}
        >
          <p className="c-footer__title">{t.cart.summary}</p>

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
                    {item.variantName}
                  </span>
                </span>
                <span className="flex-none" style={{ color: "var(--c-muted)" }}>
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
            <SummaryRow label={t.cart.subtotal} value={`₺${order.subtotal}`} />

            {Number(order.discountTotal) > 0 && (
              <SummaryRow
                label={`${t.cart.discount}${order.couponCode ? ` (${order.couponCode})` : ""}`}
                value={`−₺${order.discountTotal}`}
                accent
              />
            )}

            <SummaryRow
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
        </div>

        {/* ==================================================
            TESLIMAT
            ================================================== */}
        <div
          className="mt-4 rounded-sm border p-5"
          style={{
            borderColor: "var(--c-line)",
            background: "var(--c-surface)",
          }}
        >
          <p className="c-footer__title">{t.checkout.deliveryAddress}</p>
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
        </div>

        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link
            href={href("/hesabim/siparislerim")}
            className="c-btn c-btn--solid flex-1"
          >
            {o.myOrders}
          </Link>
          <Link href={href("/")} className="c-btn c-btn--ghost flex-1">
            {t.cart.continueShopping}
          </Link>
        </div>
      </main>
    </div>
  );
}

function SummaryRow({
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