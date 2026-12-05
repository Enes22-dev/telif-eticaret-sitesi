"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import type { ProductDetail } from "@telif-eticaret/core";
import { addToCartAction } from "@/app/[lang]/sepet/actions";
import {
  toggleFavoriteAction,
  toggleStockAlertAction,
} from "@/app/[lang]/hesabim/actions";
import { useI18n } from "@/i18n/client";

// ============================================================
//  URUN DETAY — ETKILESIMLI BOLUM
//
//  MADDE 1.1 — Buradaki tum kontroller UX icindir.
//  Fiyat, stok ve satin alinabilirlik SUNUCUDA yeniden
//  dogrulanir; butonu pasiflestirmek koruma DEGILDIR.
// ============================================================

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1L12 21l7.7-7.7 1.1-1a5.5 5.5 0 0 0 0-7.8z" />
    </svg>
  );
}

export function ProductPurchase({
  product,
  isAuthenticated,
  isFavorite = false,
  hasStockAlert = false,
}: {
  product: ProductDetail;
  isAuthenticated: boolean;
  isFavorite?: boolean;
  hasStockAlert?: boolean;
}) {
  const router = useRouter();
  const { t, href } = useI18n();

  // Varsayilan secim: satin alinabilir ILK varyant.
  // Hepsi tukendiyse ilk varyant secili gelir ki
  // fiyat ve durum bos gorunmesin.
  const defaultVariant = useMemo(
    () => product.variants.find((v) => v.available) ?? product.variants[0],
    [product.variants],
  );

  const [variantId, setVariantId] = useState(defaultVariant?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const [favorite, setFavorite] = useState(isFavorite);
  const [alert, setAlert] = useState(hasStockAlert);
  const [message, setMessage] = useState<
    { tone: "ok" | "err"; text: string } | null
  >(null);
  const [pending, startTransition] = useTransition();

  const variant =
    product.variants.find((v) => v.id === variantId) ?? defaultVariant;

  const canBuy = Boolean(variant?.available && product.availability.purchasable);
  const maxQty = variant?.maxQuantity ?? 1;

  function changeVariant(id: string) {
    setVariantId(id);
    // Yeni varyantin stogu daha azsa adedi kirp.
    const next = product.variants.find((v) => v.id === id);
    if (next && quantity > next.maxQuantity) {
      setQuantity(Math.max(1, next.maxQuantity));
    }
    setMessage(null);
  }

  function handleAdd() {
    if (!isAuthenticated) {
      router.push(href("/giris"));
      return;
    }
    if (!variant || !canBuy) return;

    startTransition(async () => {
      const fd = new FormData();
      fd.set("variantId", variant.id);
      fd.set("quantity", String(quantity));

      const result = await addToCartAction({ status: "idle" }, fd);

      if (result.status === "success") {
        setMessage({ tone: "ok", text: result.message });
        // Basliktaki sepet sayaci sunucudan geliyor;
        // yenilemeden guncellenmez.
        router.refresh();
      } else if (result.status === "error") {
        setMessage({ tone: "err", text: result.message });
      }
    });
  }

  function handleFavorite() {
    if (!isAuthenticated) {
      router.push(href("/giris"));
      return;
    }

    // Iyimser guncelleme; sunucu reddederse geri alinir.
    const next = !favorite;
    setFavorite(next);

    startTransition(async () => {
      const fd = new FormData();
      fd.set("productId", product.id);
      const result = await toggleFavoriteAction({ status: "idle" }, fd);
      if (result.status === "error") setFavorite(!next);
    });
  }

  function handleAlert() {
    if (!isAuthenticated) {
      router.push(href("/giris"));
      return;
    }

    const next = !alert;
    setAlert(next);

    startTransition(async () => {
      const fd = new FormData();
      fd.set("productId", product.id);
      const result = await toggleStockAlertAction({ status: "idle" }, fd);

      if (result.status === "error") {
        setAlert(!next);
        setMessage({ tone: "err", text: result.message });
      } else if (result.status === "success") {
        setMessage({ tone: "ok", text: result.message });
      }
    });
  }

  const showAlertButton =
    product.availability.showStockAlert && !canBuy;

  return (
    <div className="flex flex-col gap-6">
      {/* ----------------------------------------------------
          FIYAT
          ---------------------------------------------------- */}
      <div className="flex items-baseline gap-3">
        <span
          className="text-3xl font-medium sm:text-4xl"
          style={{ color: "var(--c-ink)" }}
        >
          ₺{variant?.price ?? product.basePrice}
        </span>

        {product.compareAtPrice && (
          <span
            className="text-lg line-through"
            style={{ color: "var(--c-muted)" }}
          >
            ₺{product.compareAtPrice}
          </span>
        )}
      </div>

      {/* ----------------------------------------------------
          VARYANT SECIMI
          Tek varyant varsa gosterilmez — anlamsiz secim.
          ---------------------------------------------------- */}
      {product.variants.length > 1 && (
        <fieldset className="border-0 p-0">
          <legend className="c-footer__title mb-3">{t.product.option}</legend>

          <div className="flex flex-wrap gap-2">
            {product.variants.map((v) => {
              const selected = v.id === variant?.id;
              const label = [v.colorName, v.sizeName].filter(Boolean).join(" · ")
                || v.name;

              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => changeVariant(v.id)}
                  disabled={!v.available}
                  aria-pressed={selected}
                  className="c-btn px-4! py-2.5! text-[0.75rem]!"
                  style={{
                    background: selected ? "var(--c-accent)" : "transparent",
                    color: selected ? "var(--c-bg)" : "var(--c-ink)",
                    borderColor: selected ? "var(--c-accent)" : "var(--c-line)",
                    opacity: v.available ? 1 : 0.4,
                    cursor: v.available ? "pointer" : "not-allowed",
                    // Tukenen varyant ustu cizili — renk tek
                    // basina yeterli degil.
                    textDecoration: v.available ? "none" : "line-through",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {/* ----------------------------------------------------
          STOK DURUMU
          ---------------------------------------------------- */}
      <div className="flex items-center gap-2">
        <span
          className="inline-block h-2 w-2 rounded-full"
          style={{
            background: canBuy
              ? variant?.isLow
                ? "#d08c2a"
                : "#3f8f5c"
              : "#a8392c",
          }}
          aria-hidden="true"
        />
        <span className="text-sm" style={{ color: "var(--c-muted)" }}>
          {canBuy ? variant?.stockLabel : product.availability.label}
        </span>
      </div>

      {/* ----------------------------------------------------
          ADET + SEPETE EKLE
          ---------------------------------------------------- */}
      {canBuy && (
        <div className="flex flex-wrap items-center gap-3">
          <div
            className="flex items-center rounded-xs border"
            style={{ borderColor: "var(--c-line)" }}
          >
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="c-iconbtn rounded-none!"
              aria-label={t.product.decreaseQty}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M5 12h14" />
              </svg>
            </button>

            <span
              className="min-w-10 text-center text-sm"
              style={{ color: "var(--c-ink)" }}
              aria-live="polite"
            >
              {quantity}
            </span>

            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
              disabled={quantity >= maxQty}
              className="c-iconbtn rounded-none!"
              aria-label={t.product.increaseQty}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          </div>

          <button
            type="button"
            onClick={handleAdd}
            disabled={pending}
            className="c-btn c-btn--solid flex-1"
            style={pending ? { opacity: 0.6, cursor: "wait" } : undefined}
          >
            {pending ? t.product.adding : t.product.addToCart}
          </button>

          <button
            type="button"
            onClick={handleFavorite}
            aria-pressed={favorite}
            aria-label={favorite ? t.product.removeFavorite : t.product.addFavorite}
            className="c-iconbtn"
            style={{ color: favorite ? "#c0392b" : "var(--c-muted)" }}
          >
            <HeartIcon filled={favorite} />
          </button>
        </div>
      )}

      {/* ----------------------------------------------------
          SATILAMAZ DURUM EYLEMLERI
          ---------------------------------------------------- */}
      {!canBuy && (
        <div className="flex flex-wrap items-center gap-3">
          {showAlertButton && (
            <button
              type="button"
              onClick={handleAlert}
              disabled={pending}
              className="c-btn c-btn--ghost flex-1"
            >
              {alert ? t.product.cancelStockAlert : t.product.notifyWhenInStock}
            </button>
          )}

          {product.availability.showInquiry && (
            <Link href={href("/iletisim")} className="c-btn c-btn--solid flex-1">
              {t.product.inquire}
            </Link>
          )}

          <button
            type="button"
            onClick={handleFavorite}
            aria-pressed={favorite}
            aria-label={favorite ? t.product.removeFavorite : t.product.addFavorite}
            className="c-iconbtn"
            style={{ color: favorite ? "#c0392b" : "var(--c-muted)" }}
          >
            <HeartIcon filled={favorite} />
          </button>
        </div>
      )}

      {/* ----------------------------------------------------
          GERI BILDIRIM
          ---------------------------------------------------- */}
      {message && (
        <p
          role="status"
          className="rounded-[3px] px-3 py-2.5 text-sm"
          style={{
            background:
              message.tone === "ok"
                ? "color-mix(in srgb, var(--c-accent) 12%, transparent)"
                : "rgba(168,57,44,0.12)",
            color: message.tone === "ok" ? "var(--c-accent)" : "#a8392c",
          }}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}