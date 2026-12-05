"use client";

import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toggleFavoriteAction } from "../actions";
import { useI18n } from "@/i18n/client";

// ============================================================
//  FAVORI KARTI
//
//  Urun karti ile ayni gorunumde ama tek eylem var:
//  favorilerden cikarmak. Sepete ekleme urun sayfasindan
//  yapiliyor — burada varyant secimi yok, yanlis varyant
//  eklemek kolay olurdu.
// ============================================================

type Favorite = {
  id: string;
  productId: string;
  slug: string;
  name: string;
  price: string;
  image: { url: string; altText: string | null } | null;
  isAvailable: boolean;
  inStock: boolean;
};

export function FavoriteCard({ favorite }: { favorite: Favorite }) {
  const { t, href } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function remove() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("productId", favorite.productId);
      await toggleFavoriteAction({ status: "idle" }, fd);
      router.refresh();
    });
  }

  return (
    <article className="p-card">
      {/* Durum rozeti — satista degilse veya tukendiyse */}
      {!favorite.isAvailable ? (
        <span className="p-card__badge p-card__badge--muted">
          {t.cart.problemUnavailable}
        </span>
      ) : !favorite.inStock ? (
        <span className="p-card__badge p-card__badge--warn">{t.cart.problemOutOfStock}</span>
      ) : null}

      <button
        type="button"
        onClick={remove}
        disabled={pending}
        className="p-card__fav"
        aria-pressed
        aria-label={`${favorite.name} — ${t.product.removeFavorite}`}
        style={{ color: "#c0392b" }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1L12 21l7.7-7.7 1.1-1a5.5 5.5 0 0 0 0-7.8z" />
        </svg>
      </button>

      <Link
        href={href(`/urun/${favorite.slug}`)}
        className="p-card__media block"
        aria-label={favorite.name}
      >
        {favorite.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <Image
            src={favorite.image.url}
            alt={favorite.image.altText ?? favorite.name}
            fill
            sizes="(max-width: 640px) 50vw, 33vw"
            loading="lazy"
            className="p-card__img"
            style={{ opacity: favorite.isAvailable ? 1 : 0.5 }}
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

      <div className="flex flex-1 flex-col gap-2 p-3 sm:p-4">
        <Link
          href={href(`/urun/${favorite.slug}`)}
          className="text-sm leading-snug no-underline"
          style={{ color: "var(--c-ink)" }}
        >
          {favorite.name}
        </Link>

        <span
          className="mt-auto text-base font-medium"
          style={{ color: "var(--c-ink)" }}
        >
          ₺{favorite.price}
        </span>
      </div>
    </article>
  );
}