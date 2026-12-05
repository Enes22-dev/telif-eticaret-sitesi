import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@telif-eticaret/core";
import { listMyOrders } from "./siparislerim/actions";
import { listMyFavorites } from "./actions";
import { getI18n } from "@/i18n/server";

// KİŞİSEL VERİ — ASLA önbelleğe alınmaz (force-dynamic)
export const dynamic = "force-dynamic";

// ============================================================
//  HESABIM — GENEL BAKIS
//
//  Kisa ve eyleme donuk. Kullanici buraya "ne oldu" diye
//  gelir; uzun bir panel yerine son siparisi ve hizli
//  baglantilari gosteriyoruz.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.header.account,
    robots: { index: false, follow: false },
  };
}

export default async function HesabimPage() {
  const [session, { t, href, intl }] = await Promise.all([
    getSession(),
    getI18n(),
  ]);
  const a = t.account;
  if (!session) return null; // layout zaten yonlendirdi

  const [orders, favorites] = await Promise.all([
    listMyOrders(1),
    listMyFavorites(1),
  ]);

  const lastOrder = orders.orders[0] ?? null;
  const firstName = session.user.fullName.split(" ")[0];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="c-section-title">{a.greeting(firstName)}</h1>
        <div className="c-flourish" aria-hidden="true" />
      </div>

      {/* ====================================================
          OZET KARTLAR
          ==================================================== */}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label={a.totalOrders}
          value={String(orders.total)}
          href={href("/hesabim/siparislerim")}
        />
        <StatCard
          label={a.favoriteProducts}
          value={String(favorites.total)}
          href={href("/hesabim/favorilerim")}
        />
        <StatCard
          label={a.savedAddresses}
          value="—"
          href={href("/hesabim/adreslerim")}
          hint={a.manageAddresses}
        />
      </div>

      {/* ====================================================
          SON SIPARIS
          ==================================================== */}
      <section aria-labelledby="son-siparis">
        <div className="flex items-end justify-between gap-4">
          <h2 id="son-siparis" className="c-footer__title">
            {a.lastOrder}
          </h2>

          {orders.total > 0 && (
            <Link href={href("/hesabim/siparislerim")} className="link-muted">
              {a.seeAll}
            </Link>
          )}
        </div>

        <div className="mt-4">
          {lastOrder ? (
            <Link
              href={href(`/hesabim/siparislerim/${lastOrder.orderNumber}`)}
              className="a-card block no-underline"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p
                    className="text-sm tracking-wider"
                    style={{ color: "var(--c-accent)" }}
                  >
                    {lastOrder.orderNumber}
                  </p>
                  <p
                    className="mt-1 text-xs"
                    style={{ color: "var(--c-muted)" }}
                  >
                    {new Date(lastOrder.createdAt).toLocaleDateString(intl, {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                </div>

                <StatusBadge label={lastOrder.statusLabel} status={lastOrder.status} />
              </div>

              <p
                className="mt-4 text-sm"
                style={{ color: "var(--c-muted)" }}
              >
                {lastOrder.items
                  .slice(0, 2)
                  .map((i) => i.productName)
                  .join(", ")}
                {lastOrder._count.items > 2 &&
                  ` ${a.andMore(lastOrder._count.items - 2)}`}
              </p>

              <p
                className="mt-3 text-base font-medium"
                style={{ color: "var(--c-ink)" }}
              >
                ₺{lastOrder.grandTotal}
              </p>
            </Link>
          ) : (
            <div className="a-card text-center">
              <p className="text-sm" style={{ color: "var(--c-muted)" }}>
                {a.noOrders}
              </p>
              <Link href={href("/")} className="c-btn c-btn--solid mt-5">
                {a.startShopping}
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* ====================================================
          HIZLI ERISIM
          ==================================================== */}
      <section aria-labelledby="hizli">
        <h2 id="hizli" className="c-footer__title">
          {a.quickAccess}
        </h2>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <QuickLink
            href={href("/hesabim/guvenlik")}
            title={a.nav.security}
            desc={a.securityDesc}
          />
          <QuickLink
            href={href("/hesabim/adreslerim")}
            title={a.nav.addresses}
            desc={a.addressesDesc}
          />
          <QuickLink
            href={href("/hesabim/bildirim-tercihleri")}
            title={a.nav.notifications}
            desc={a.notificationsDesc}
          />
          <QuickLink
            href={href("/iletisim")}
            title={a.help}
            desc={a.helpDesc}
          />
        </div>
      </section>
    </div>
  );
}

function StatCard({
  label,
  value,
  href,
  hint,
}: {
  label: string;
  value: string;
  href: string;
  hint?: string;
}) {
  return (
    <Link href={href} className="a-card block no-underline">
      <p className="field__label">{label}</p>
      <p
        className="font-display mt-2"
        style={{ fontSize: "1.75rem", fontWeight: 400, color: "var(--c-ink)" }}
      >
        {value}
      </p>
      {hint && (
        <p className="mt-1 text-xs" style={{ color: "var(--c-muted)" }}>
          {hint}
        </p>
      )}
    </Link>
  );
}

function QuickLink({
  href,
  title,
  desc,
}: {
  href: string;
  title: string;
  desc: string;
}) {
  return (
    <Link href={href} className="a-card block no-underline">
      <p className="text-sm" style={{ color: "var(--c-ink)" }}>
        {title}
      </p>
      <p className="mt-1 text-xs" style={{ color: "var(--c-muted)" }}>
        {desc}
      </p>
    </Link>
  );
}

export function StatusBadge({
  label,
  status,
}: {
  label: string;
  /** Siparis durum kodu — ton METNE degil koda gore secilir (cok dilli). */
  status: string;
}) {
  // Duruma gore ton. Metin her zaman var — renk tek
  // basina anlam tasimiyor.
  const tone =
    status === "CANCELLED" || status === "CANCEL_REQUESTED"
    ? { bg: "rgba(168,57,44,0.14)", fg: "#d97a6c" }
    : status === "DELIVERED"
      ? { bg: "rgba(63,143,92,0.16)", fg: "#6bbf8a" }
      : status === "PENDING_PAYMENT"
        ? { bg: "color-mix(in srgb, var(--c-gold) 16%, transparent)", fg: "var(--c-gold)" }
        : {
            bg: "color-mix(in srgb, var(--c-accent) 14%, transparent)",
            fg: "var(--c-accent)",
          };

  return (
    <span className="a-status" style={{ background: tone.bg, color: tone.fg }}>
      {label}
    </span>
  );
}