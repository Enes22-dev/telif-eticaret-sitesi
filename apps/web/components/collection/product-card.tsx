"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { CollectionProduct } from "@telif-eticaret/core";
import { addToCartAction } from "@/app/[lang]/sepet/actions";
import { toggleFavoriteAction } from "@/app/[lang]/hesabim/actions";
import { useI18n } from "@/i18n/client";
// ============================================================
//  URUN KARTI
//
//  MADDE 1.1 — Fiyat ve satin alinabilirlik SUNUCUDAN gelir.
//  Buradaki "purchasable" yalnizca butonu pasifleştirir;
//  gercek kontrol addToCartAction icinde tekrar yapilir.
//  Client tarafi kontrol UX'tir, guvenlik DEGILDIR.
// ============================================================

function HeartIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1L12 21l7.7-7.7 1.1-1a5.5 5.5 0 0 0 0-7.8z" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function ProductCard({
  product,
  isAuthenticated,
  isFavorite = false,
}: {
  product: CollectionProduct;
  isAuthenticated: boolean;
  isFavorite?: boolean;
}) {
  const router = useRouter();
  const { t, href } = useI18n();
  const [favorite, setFavorite] = useState(isFavorite);
  const [added, setAdded] = useState(false);
  const [pending, startTransition] = useTransition();

  const tagText = [
    product.badges.isNew && t.product.badgeNew,
    product.badges.popular && t.product.badgePopular,
    product.badges.discount && t.product.badgeDiscount,
  ]
    .filter(Boolean)
    .join(", ");

  const badgeTone =
    product.tone === "warn"
      ? "p-card__badge--warn"
      : product.tone === "special"
        ? "p-card__badge--special"
        : "p-card__badge--muted";

  function handleFavorite() {
    // Giris yoksa dogrudan giris sayfasina.
    if (!isAuthenticated) {
    router.push(href("/giris"));
      return;
    }

    // Iyimser guncelleme: kalp hemen doluyor.
    // Sunucu reddederse geri aliyoruz.
    const next = !favorite;
    setFavorite(next);

    startTransition(async () => {
      const fd = new FormData();
      fd.set("productId", product.id);
      const result = await toggleFavoriteAction({ status: "idle" }, fd);

      if (result.status === "error") setFavorite(!next);
    });
  }

  function handleAdd() {
    if (!isAuthenticated) {
    router.push(href("/giris"));
      return;
    }

    if (!product.defaultVariantId) return;

    startTransition(async () => {
      const fd = new FormData();
      fd.set("variantId", product.defaultVariantId!);
      fd.set("quantity", "1");

      const result = await addToCartAction({ status: "idle" }, fd);

      if (result.status === "success") {
        setAdded(true);
        setTimeout(() => setAdded(false), 2000);
      }
    });
  }

  return (
    <article className="p-card">
      {/*
        ROZET YIGINI — hepsi AYNI KOSEDE (sol ust).

        Once durum (TÜKENDİ / ÖN SİPARİŞ), sonra pazarlama
        etiketleri. Onceki hali etiketleri sag uste, kalp
        butonunun altina koyuyordu; iki ayri koseye bakmak
        gerekiyordu ve etiketin gorunup gorunmedigi belli
        olmuyordu.

        Sira: durum > YENİ > POPÜLER > İNDİRİM. Durum en
        ustte cunku satin alinabilirligi o belirler; digerleri
        pazarlama.
      */}
      <div className="p-card__badges">
        {product.tone !== "ok" && (
          <span className={`p-card__badge ${badgeTone}`}>
            {product.availabilityLabel}
          </span>
        )}

        {product.badges.isNew && (
          <span className="p-card__badge p-card__badge--new">{t.product.badgeNew}</span>
        )}
        {product.badges.popular && (
          <span className="p-card__badge p-card__badge--popular">{t.product.badgePopular}</span>
        )}
        {product.badges.discount && (
          <span className="p-card__badge p-card__badge--discount">{t.product.badgeDiscount}</span>
        )}
      </div>

      <button
        type="button"
        className="p-card__fav"
        onClick={handleFavorite}
        aria-pressed={favorite}
        aria-label={
          favorite ? t.product.removeFavorite : t.product.addFavorite
        }
      >
        <HeartIcon filled={favorite} />
      </button>

      <Link
        href={href(`/urun/${product.slug}`)}
        className="p-card__media block"
        aria-label={product.name}
      >
        {product.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <Image
            src={product.image.url}
            alt={product.image.altText ?? product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            loading="lazy"
            className="p-card__img"
          />
        ) : (
          <div
            className="flex h-full items-center justify-center text-xs"
            style={{ color: "var(--c-muted)" }}
          >
            {t.product.noImage}
          </div>
        )}
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4">
        <Link
          href={href(`/urun/${product.slug}`)}
          className="text-sm leading-snug no-underline sm:text-[0.9375rem]"
          style={{ color: "var(--c-ink)" }}
        >
          {product.name}

          {/*
            Etiketler gorsel katmanda aria-hidden. Ekran okuyucu
            kullanicisi bilgiyi kaybetmesin diye urun adinin
            yaninda metin olarak veriliyor.
          */}
          {tagText && <span className="sr-only"> — {tagText}</span>}
        </Link>

        <div className="mt-auto flex items-center justify-between gap-2">
          <div className="flex flex-col">
            {product.compareAtPrice && (
              <span
                className="text-xs line-through"
                style={{ color: "var(--c-muted)" }}
              >
                ₺{product.compareAtPrice}
              </span>
            )}
            <span
              className="text-base font-medium sm:text-lg"
              style={{ color: "var(--c-ink)" }}
            >
              ₺{product.price}
            </span>
          </div>

          <button
            type="button"
            className="p-card__add"
            onClick={handleAdd}
            disabled={!product.purchasable || pending}
            aria-label={
              product.purchasable
                ? `${product.name} — ${t.product.addToCart}`
                : `${product.name} — ${product.availabilityLabel}`
            }
            title={product.purchasable ? t.product.addToCart : product.availabilityLabel}
          >
            {added ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" />
              </svg>
            ) : (
              <PlusIcon />
            )}
          </button>
        </div>
      </div>
    </article>
  );
}