import type { Metadata } from "next";
import Link from "next/link";
import { listMyOrders } from "./actions";
import { StatusBadge } from "../page";
import { getI18n } from "@/i18n/server";

// KİŞİSEL VERİ — ASLA önbelleğe alınmaz (force-dynamic)
export const dynamic = "force-dynamic";

// ============================================================
//  SIPARISLERIM
//
//  MADDE 1.3 — listMyOrders sorgusu userId ile filtreleniyor.
//  Sayfa numarasi URL'den geliyor ama sorgu icinde
//  sinirlaniyor; bozuk deger sayfayi kirmaz.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.account.nav.orders,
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

export default async function SiparislerimPage({
  searchParams,
}: {
  searchParams: Promise<{ sayfa?: string }>;
}) {
  const [{ sayfa }, { t, href, intl }] = await Promise.all([searchParams, getI18n()]);

  const parsed = Number.parseInt(sayfa ?? "1", 10);
  const page = Number.isFinite(parsed) && parsed > 0 ? parsed : 1;

  const result = await listMyOrders(page);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="c-section-title">{t.account.nav.orders}</h1>
        <div className="c-flourish" aria-hidden="true" />

        {result.total > 0 && (
          <p className="mt-4 text-sm" style={{ color: "var(--c-muted)" }}>
            {t.account.orderCount(result.total)}
          </p>
        )}
      </div>

      {result.orders.length === 0 ? (
        <div className="a-card text-center">
          <p className="text-sm" style={{ color: "var(--c-muted)" }}>
            {t.account.noOrders}
          </p>
          <Link href={href("/")} className="c-btn c-btn--solid mt-5">
            {t.account.startShopping}
          </Link>
        </div>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {result.orders.map((order) => (
              <article key={order.id} className="a-card">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p
                      className="text-sm tracking-wider"
                      style={{ color: "var(--c-accent)" }}
                    >
                      {order.orderNumber}
                    </p>
                    <p
                      className="mt-1 text-xs"
                      style={{ color: "var(--c-muted)" }}
                    >
                      {formatDate(order.createdAt, intl)}
                    </p>
                  </div>

                  <StatusBadge label={order.statusLabel} status={order.status} />
                </div>

                {/* Ilk uc urun onizlemesi */}
                <ul className="mt-4 flex flex-col gap-1.5">
                  {order.items.map((item, i) => (
                    <li
                      key={i}
                      className="flex gap-2 text-sm"
                      style={{ color: "var(--c-muted)" }}
                    >
                      <span className="flex-none">{item.quantity}×</span>
                      <span className="min-w-0 truncate">
                        {item.productName}
                        <span className="text-xs"> · {item.variantName}</span>
                      </span>
                    </li>
                  ))}

                  {order._count.items > order.items.length && (
                    <li className="text-xs" style={{ color: "var(--c-muted)" }}>
                      {t.account.andMore(order._count.items - order.items.length)}
                    </li>
                  )}
                </ul>

                {order.trackingNumber && (
                  <p
                    className="mt-3 text-xs"
                    style={{ color: "var(--c-muted)" }}
                  >
                    {order.shippingCarrier} · {order.trackingNumber}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <span
                    className="text-base font-medium"
                    style={{ color: "var(--c-ink)" }}
                  >
                    ₺{order.grandTotal}
                  </span>

                  <Link
                    href={href(`/hesabim/siparislerim/${order.orderNumber}`)}
                    className="c-btn c-btn--ghost px-5! py-2.5! text-[0.6875rem]!"
                  >
                    {t.account.details}
                  </Link>
                </div>
              </article>
            ))}
          </div>

          {result.pageCount > 1 && (
            <Pagination page={result.page} pageCount={result.pageCount} />
          )}
        </>
      )}
    </div>
  );
}

async function Pagination({
  page,
  pageCount,
}: {
  page: number;
  pageCount: number;
}) {
  const { t, href } = await getI18n();
  const base = href("/hesabim/siparislerim");

  return (
    <nav
      className="flex items-center justify-center gap-2"
      aria-label={t.common.pagination}
    >
      {page > 1 && (
        <Link
          href={`${base}?sayfa=${page - 1}`}
          className="c-btn c-btn--ghost px-4! py-2.5!"
          aria-label={t.common.previousPage}
        >
          <span aria-hidden="true" className="dir-arrow">←</span>
        </Link>
      )}

      <span className="text-sm" style={{ color: "var(--c-muted)" }}>
        {page} / {pageCount}
      </span>

      {page < pageCount && (
        <Link
          href={`${base}?sayfa=${page + 1}`}
          className="c-btn c-btn--ghost px-4! py-2.5!"
          aria-label={t.common.nextPage}
        >
          <span aria-hidden="true" className="dir-arrow">→</span>
        </Link>
      )}
    </nav>
  );
}