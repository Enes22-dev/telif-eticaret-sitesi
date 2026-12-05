"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { CartWithDiscount } from "@/app/[lang]/sepet/coupon-actions";
import {
  updateQuantityAction,
  removeFromCartAction,
  fixCartAction,
} from "@/app/[lang]/sepet/actions";
import {
  applyCouponAction,
  removeCouponAction,
} from "@/app/[lang]/sepet/coupon-actions";
import { useI18n } from "@/i18n/client";
import type { CountryOption } from "@/lib/country-codes";

// ============================================================
//  SEPET ARAYUZU
//
//  MADDE 1.1 — Buradaki tutarlar SUNUCUDAN gelir ve
//  hicbiri istemcide hesaplanmaz. Adet degisince sayfa
//  yenilenir, tutarlar sunucudan taze okunur.
// ============================================================


function TrashIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    </svg>
  );
}

export function CartClient({
  cart,
  countries,
}: {
  cart: CartWithDiscount;
  /** Ulke listesi — sunucuda, musterinin dilinde hazirlanir. */
  countries: CountryOption[];
}) {
  const router = useRouter();
  const { t, href } = useI18n();
  const problemLabel: Record<string, string> = {
    UNAVAILABLE: t.cart.problemUnavailable,
    OUT_OF_STOCK: t.cart.problemOutOfStock,
    INSUFFICIENT_STOCK: t.cart.problemInsufficientStock,
  };
  const [pending, startTransition] = useTransition();
  const [countryPending, startCountryTransition] = useTransition();
  const [couponCode, setCouponCode] = useState("");
  const [couponError, setCouponError] = useState<string | null>(null);

  function updateQuantity(itemId: string, quantity: number) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("itemId", itemId);
      fd.set("quantity", String(quantity));
      await updateQuantityAction({ status: "idle" }, fd);
      router.refresh();
    });
  }

  function removeItem(itemId: string) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("itemId", itemId);
      await removeFromCartAction({ status: "idle" }, fd);
      router.refresh();
    });
  }

  function fixCart() {
    startTransition(async () => {
      await fixCartAction();
      router.refresh();
    });
  }

  function applyCoupon() {
    setCouponError(null);

    startTransition(async () => {
      const fd = new FormData();
      fd.set("code", couponCode);
      const result = await applyCouponAction({ status: "idle" }, fd);

      if (result.status === "error") {
        setCouponError(result.message);
      } else {
        setCouponCode("");
        router.refresh();
      }
    });
  }

  function removeCoupon() {
    startTransition(async () => {
      await removeCouponAction();
      router.refresh();
    });
  }

  // ----------------------------------------------------------
  //  BOS SEPET
  // ----------------------------------------------------------
  if (cart.lines.length === 0) {
    return (
      <div className="py-20 text-center">
        <p
          className="font-display"
          style={{
            fontSize: "1.5rem",
            fontWeight: 400,
            color: "var(--c-ink)",
          }}
        >
          {t.cart.empty}
        </p>
        <p className="mt-3 text-sm" style={{ color: "var(--c-muted)" }}>
          {t.cart.emptyHint}
        </p>
        <Link href={href("/")} className="c-btn c-btn--solid mt-8">
          {t.cart.goToCollections}
        </Link>
      </div>
    );
  }

  const hasProblem = cart.lines.some((l) => l.problem !== null);

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_22rem] lg:gap-10">
      {/* ====================================================
          SEPET SATIRLARI
          ==================================================== */}
      <div className="flex flex-col gap-3">
        {hasProblem && (
          <div
            className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border p-4"
            style={{
              borderColor: "rgba(168,57,44,0.4)",
              background: "rgba(168,57,44,0.1)",
            }}
            role="alert"
          >
            <p className="text-sm" style={{ color: "#e8a79c" }}>
              {t.cart.problemNotice}
            </p>
            <button
              type="button"
              onClick={fixCart}
              disabled={pending}
              className="c-btn c-btn--ghost px-4! py-2.5! text-[0.6875rem]!"
            >
              {t.cart.fixCart}
            </button>
          </div>
        )}

        {cart.lines.map((line) => (
          <article
            key={line.itemId}
            className="flex gap-3 rounded-sm border p-3 sm:gap-4 sm:p-4"
            style={{
              borderColor: line.problem
                ? "rgba(168,57,44,0.35)"
                : "var(--c-line)",
              background: "var(--c-surface)",
              // Sorunlu satir soluk — ama TEK BASINA renge
              // guvenmiyoruz, rozet metni de var.
              opacity: line.problem ? 0.7 : 1,
            }}
          >
            {/*
              Gorsel

              "relative" ZORUNLU. Icerideki <Image fill /> mutlak
              konumlanir (position:absolute; inset:0) ve en yakin
              KONUMLANDIRILMIS atasina yaslanir. Bu kutuda relative
              olmadigi icin gorsel sayfa govdesine yaslaniyor,
              ekrani kaplayacak kadar buyuyordu.

              Ikinci belirti de bundandi: buyuyen gorsel bir
              <Link> icinde oldugu icin sayfanin genis bir alani
              tiklanabilir hale geliyor ve nereye basilsa urun
              sayfasina gidiyordu.
            */}
            <Link
              href={href(`/urun/${line.productSlug}`)}
              className="relative h-20 w-20 flex-none overflow-hidden rounded-[3px] sm:h-24 sm:w-24"
              style={{ background: "var(--c-bg)" }}
            >
              {line.imageUrl ? (
                <Image
                  src={line.imageUrl}
                  alt={line.productName}
                  fill
                  // Kutu 80px (mobil) / 96px (sm+). Onceki "64px"
                  // degeri kutudan kucuktu ve tarayici gereginden
                  // dusuk cozunurluklu dosya seciyordu.
                  sizes="(max-width: 640px) 80px, 96px"
                  loading="lazy"
                  className="object-contain"
                />
              ) : (
                <span className="sr-only">{t.product.noImage}</span>
              )}
            </Link>

            {/* Bilgi */}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={href(`/urun/${line.productSlug}`)}
                    className="block truncate text-sm no-underline sm:text-[0.9375rem]"
                    style={{ color: "var(--c-ink)" }}
                  >
                    {line.productName}
                  </Link>
                  <p
                    className="mt-0.5 truncate text-xs"
                    style={{ color: "var(--c-muted)" }}
                  >
                    {line.variantName}
                  </p>

                  {line.problem && (
                    <span
                      className="p-card__badge mt-2 inline-block p-card__badge--warn"
                      style={{ position: "static" }}
                    >
                      {problemLabel[line.problem]}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => removeItem(line.itemId)}
                  disabled={pending}
                  className="c-iconbtn h-8! w-8! flex-none"
                  aria-label={t.cart.removeItem(line.productName)}
                >
                  <TrashIcon />
                </button>
              </div>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                {/* Adet */}
                <div
                  className="flex items-center rounded-xs border"
                  style={{ borderColor: "var(--c-line)" }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(line.itemId, line.quantity - 1)
                    }
                    disabled={pending || line.quantity <= 1}
                    className="c-iconbtn h-8! w-8! rounded-none!"
                    aria-label={t.product.decreaseQty}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <path d="M5 12h14" />
                    </svg>
                  </button>

                  <span
                    className="min-w-8 text-center text-sm"
                    style={{ color: "var(--c-ink)" }}
                  >
                    {line.quantity}
                  </span>

                  <button
                    type="button"
                    onClick={() =>
                      updateQuantity(line.itemId, line.quantity + 1)
                    }
                    disabled={
                      pending || line.quantity >= line.availableStock
                    }
                    className="c-iconbtn h-8! w-8! rounded-none!"
                    aria-label={t.product.increaseQty}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <path d="M12 5v14M5 12h14" />
                    </svg>
                  </button>
                </div>

                <div className="text-end">
                  <p className="text-xs" style={{ color: "var(--c-muted)" }}>
                    ₺{line.unitPrice} × {line.quantity}
                  </p>
                  <p
                    className="text-sm font-medium sm:text-base"
                    style={{ color: "var(--c-ink)" }}
                  >
                    ₺{line.lineTotal}
                  </p>
                </div>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* ====================================================
          OZET
          ==================================================== */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div
          className="flex flex-col gap-5 rounded-sm border p-5"
          style={{
            borderColor: "var(--c-line)",
            background: "var(--c-surface)",
          }}
        >
          <h2 className="c-footer__title">{t.cart.summary}</h2>

          {/* ---- KUPON ---- */}
          <div className="flex flex-col gap-2">
            {cart.couponCode ? (
              <div
                className="flex items-center justify-between gap-2 rounded-[3px] border px-3 py-2.5"
                style={{
                  borderColor: cart.couponWarning
                    ? "rgba(168,57,44,0.4)"
                    : "var(--c-line)",
                }}
              >
                <div className="min-w-0">
                  <p
                    className="truncate text-sm"
                    style={{ color: "var(--c-ink)" }}
                  >
                    {cart.couponCode}
                  </p>
                  {cart.couponWarning ? (
                    <p className="mt-0.5 text-xs" style={{ color: "#d97a6c" }}>
                      {cart.couponWarning}
                    </p>
                  ) : (
                    <p
                      className="mt-0.5 text-xs"
                      style={{ color: "var(--c-accent)" }}
                    >
                      {t.cart.discountAmount(cart.discount)}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={removeCoupon}
                  disabled={pending}
                  className="link-muted flex-none text-xs!"
                >
                  {t.cart.remove}
                </button>
              </div>
            ) : (
              <>
                <div className="flex gap-2">
                  <label htmlFor="coupon" className="sr-only">
                    {t.cart.couponCode}
                  </label>
                  <input
                    id="coupon"
                    name="code"
                    className="c-input"
                    placeholder={t.cart.couponCode}
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    maxLength={50}
                  />
                  <button
                    type="button"
                    onClick={applyCoupon}
                    disabled={pending || couponCode.trim() === ""}
                    className="c-btn c-btn--ghost flex-none px-4!"
                  >
                    {t.cart.apply}
                  </button>
                </div>

                {couponError && (
                  <p className="field__error" role="alert">
                    {couponError}
                  </p>
                )}
              </>
            )}
          </div>

          <div
            className="h-px w-full"
            style={{ background: "var(--c-line)" }}
            aria-hidden="true"
          />

          {/* ---- TUTARLAR ---- */}
          <dl className="flex flex-col gap-2.5 text-sm">
            <Row label={t.cart.subtotal} value={`₺${cart.subtotal}`} />

            {Number(cart.discount) > 0 && (
              <Row
                label={t.cart.discount}
                value={`−₺${cart.discount}`}
                tone="accent"
              />
            )}

            <Row
              label={t.cart.shipping}
              value={
                Number(cart.shippingFee) === 0
                  ? t.cart.free
                  : `₺${cart.shippingFee}`
              }
            />
          </dl>

          {/*
            TAHMINI kargo ulkesi. Secim adres cubuguna (?ulke=DE) yazilir,
            sunucu izinli listeyle dogrular ve tutari yeniden hesaplar.
            Hicbir yere KAYDEDILMEZ; siparis tutari adresten hesaplanir.
          */}
          <div className="field">
            <label className="field__label" htmlFor="cart-country">
              {t.cart.shippingCountry}
            </label>
            <select
              id="cart-country"
              className="field__input"
              value={cart.shippingCountry}
              disabled={countryPending}
              onChange={(e) => {
                const code = e.target.value;
                if (!/^[A-Z]{2}$/.test(code)) return;
                startCountryTransition(() => {
                  router.replace(`?ulke=${encodeURIComponent(code)}`, { scroll: false });
                });
              }}
            >
              {countries.map((c) => (
                <option key={c.iso2} value={c.iso2}>
                  {c.flag} {c.name}
                </option>
              ))}
            </select>
            <span className="field__hint">{t.cart.shippingEstimateNote}</span>
          </div>

          {cart.amountToFreeShipping && (
            <p
              className="rounded-[3px] px-3 py-2.5 text-xs leading-relaxed"
              style={{
                background: "color-mix(in srgb, var(--c-accent) 10%, transparent)",
                color: "var(--c-accent)",
              }}
            >
              {t.cart.toFreeShipping(cart.amountToFreeShipping)}
            </p>
          )}

          <div
            className="h-px w-full"
            style={{ background: "var(--c-line)" }}
            aria-hidden="true"
          />

          <div className="flex items-baseline justify-between">
            <span className="text-sm" style={{ color: "var(--c-muted)" }}>
              {t.cart.total}
            </span>
            <span
              className="text-xl font-medium"
              style={{ color: "var(--c-ink)" }}
            >
              ₺{cart.grandTotal}
            </span>
          </div>

          {/*
            Sorunlu satir varsa odemeye gecilemez.
            Buton pasifligi UX'tir — sunucu tarafinda
            validateCartForCheckout ayni kontrolu yapiyor.
          */}
          {hasProblem ? (
            <button
              type="button"
              disabled
              className="c-btn c-btn--solid w-full"
              style={{ opacity: 0.4, cursor: "not-allowed" }}
            >
              {t.cart.checkout}
            </button>
          ) : (
            <Link href={href("/odeme")} className="c-btn c-btn--solid w-full">
              {t.cart.checkout}
            </Link>
          )}

          <Link
            href={href("/")}
            className="link-muted text-center"
          >
            {t.cart.continueShopping}
          </Link>
        </div>
      </aside>
    </div>
  );
}

function Row({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "accent";
}) {
  return (
    <div className="flex items-center justify-between">
      <dt style={{ color: "var(--c-muted)" }}>{label}</dt>
      <dd
        style={{
          color: tone === "accent" ? "var(--c-accent)" : "var(--c-ink)",
        }}
      >
        {value}
      </dd>
    </div>
  );
}