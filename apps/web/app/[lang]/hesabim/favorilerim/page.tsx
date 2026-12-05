import type { Metadata } from "next";
import Link from "next/link";
import { listMyFavorites } from "../actions";
import { FavoriteCard } from "./favorite-card";
import { getI18n } from "@/i18n/server";

// KİŞİSEL VERİ — ASLA önbelleğe alınmaz (force-dynamic)
export const dynamic = "force-dynamic";

// ============================================================
//  FAVORILERIM
//
//  Arsivlenen urun listeden SILINMEZ — "Artik satista degil"
//  rozetiyle kalir. Kullanicinin listesinden habersizce
//  kayit yok olmamali.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.account.nav.favorites,
    robots: { index: false, follow: false },
  };
}

export default async function FavorilerimPage({
  searchParams,
}: {
  searchParams: Promise<{ sayfa?: string }>;
}) {
  const [{ sayfa }, { t, href }] = await Promise.all([searchParams, getI18n()]);

  const parsed = Number.parseInt(sayfa ?? "1", 10);
  const page = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;

  const result = await listMyFavorites(page);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="c-section-title">{t.account.nav.favorites}</h1>
        <div className="c-flourish" aria-hidden="true" />

        {result.total > 0 && (
          <p className="mt-4 text-sm" style={{ color: "var(--c-muted)" }}>
            {t.common.productCount(result.total)}
          </p>
        )}
      </div>

      {result.favorites.length === 0 ? (
        <div className="a-card text-center">
          <p className="text-sm" style={{ color: "var(--c-muted)" }}>
            {t.account.noFavorites}
          </p>
          <p className="mt-2 text-xs" style={{ color: "var(--c-muted)" }}>
            {t.account.noFavoritesHint}
          </p>
          <Link href={href("/")} className="c-btn c-btn--solid mt-5">
            {t.cart.goToCollections}
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {result.favorites.map((favorite) => (
              <FavoriteCard key={favorite.id} favorite={favorite} />
            ))}
          </div>

          {result.pageCount > 1 && (
            <nav
              className="flex items-center justify-center gap-2"
              aria-label={t.common.pagination}
            >
              {result.page > 1 && (
                <Link
                  href={`${href("/hesabim/favorilerim")}?sayfa=${result.page - 1}`}
                  className="c-btn c-btn--ghost px-4! py-2.5!"
                  aria-label={t.common.previousPage}
                >
                  <span aria-hidden="true" className="dir-arrow">←</span>
                </Link>
              )}

              <span className="text-sm" style={{ color: "var(--c-muted)" }}>
                {result.page} / {result.pageCount}
              </span>

              {result.page < result.pageCount && (
                <Link
                  href={`${href("/hesabim/favorilerim")}?sayfa=${result.page + 1}`}
                  className="c-btn c-btn--ghost px-4! py-2.5!"
                  aria-label={t.common.nextPage}
                >
                  <span aria-hidden="true" className="dir-arrow">→</span>
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </div>
  );
}