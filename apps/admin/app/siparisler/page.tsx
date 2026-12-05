import type { Metadata } from "next";
import Link from "next/link";
import { listOrders } from "./actions";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";

// ============================================================
//  SIPARISLER — LISTE EKRANI (Madde 29)
//
//  GUvenlik (Madde 2):
//   - listOrders: requireAdmin + zod (status enum, page 1..400).
//     Client status manipule edemez; sadece gecerli enum.
//   - Arama: orderNumber/shipFullName/shipPhone/user.email —
//     hassas alan DEGIL (e-posta gorunur, Madde 5.3'e gore
//     loglanmaz ama listede gosterilebilir).
//   - IDOR yok: admin tum siparisleri gorur.
// ============================================================

export const metadata: Metadata = { title: "Siparişler" };

const STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: "Ödeme bekliyor",
  PAID: "Ödendi",
  PREPARING: "Hazırlanıyor",
  SHIPPED: "Kargoda",
  DELIVERED: "Teslim edildi",
  CANCEL_REQUESTED: "İptal talebi",
  CANCELLED: "İptal",
  REFUND_REQUESTED: "İade talebi",
  REFUNDED: "İade edildi",
};

type SearchParams = Promise<{
  q?: string;
  durum?: string;
  sayfa?: string;
}>;

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await guardAdminPage();
  const sp = await searchParams;

  const query = sp.q?.toString().slice(0, 100);
  const status = sp.durum?.toString();
  const page = Math.max(1, Number(sp.sayfa) || 1);

  const result = await listOrders({ query, status, page });
  const { orders, total, pageCount } = result;

  return (
    <AdminShell>
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="text-lg" style={{ color: "var(--color-text)" }}>
            Siparişler
          </h1>
          <p className="hint">{total} sipariş</p>
        </div>

        {/* FILTRE */}
        <form className="panel p-3" method="get">
          <div className="flex flex-wrap items-end gap-3">
            <div className="field" style={{ minWidth: "14rem", flex: "1 1 14rem" }}>
              <label className="label" htmlFor="q">
                Arama
              </label>
              <input
                id="q"
                name="q"
                className="input"
                defaultValue={query ?? ""}
                placeholder="Sipariş no, ad, telefon veya e-posta"
              />
            </div>

            <div className="field" style={{ minWidth: "12rem" }}>
              <label className="label" htmlFor="durum">
                Durum
              </label>
              <select id="durum" name="durum" className="select" defaultValue={status ?? ""}>
                <option value="">Tümü</option>
                {Object.entries(STATUS_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="btn btn--ghost btn--sm">
              Filtrele
            </button>
          </div>
        </form>

        {/* TABLO */}
        <div className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Sipariş listesi</h2>
          </div>

          {orders.length === 0 ? (
            <p className="empty">Sipariş bulunamadı.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>No</th>
                    <th>Müşteri</th>
                    <th className="num">Tutar</th>
                    <th>Durum</th>
                    <th>Tarih</th>
                    <th aria-label="İşlemler" />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="mono">
                        <Link
                          href={`/siparisler/${o.id}`}
                          className="no-underline"
                          style={{ color: "var(--color-gold-soft)" }}
                        >
                          {o.orderNumber}
                        </Link>
                      </td>
                      <td>
                        <div>{o.shipFullName || o.user.fullName}</div>
                        <div
                          className="text-[0.6875rem]"
                          style={{ color: "var(--color-faint)" }}
                        >
                          {o.user.email}
                        </div>
                      </td>
                      <td className="num mono">
                        ₺{Number(o.grandTotal).toLocaleString("tr-TR", {
                          minimumFractionDigits: 2,
                        })}
                      </td>
                      <td>
                        <StatusBadge status={o.status} />
                      </td>
                      <td style={{ color: "var(--color-dim)" }}>
                        {new Date(o.createdAt).toLocaleDateString("tr-TR")}
                      </td>
                      <td>
                        <Link href={`/siparisler/${o.id}`} className="link">
                          Detay
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* SAYFALAMA */}
        {pageCount > 1 && (
          <div className="flex items-center justify-center gap-2">
            {Array.from({ length: pageCount }, (_, i) => i + 1).map((n) => {
              const params = new URLSearchParams();
              if (query) params.set("q", query);
              if (status) params.set("durum", status);
              params.set("sayfa", String(n));
              return (
                <Link
                  key={n}
                  href={`/siparisler?${params.toString()}`}
                  className="btn btn--sm"
                  style={{
                    background: n === page ? "var(--color-gold)" : "transparent",
                    color: n === page ? "var(--color-on-gold)" : "var(--color-dim)",
                    borderColor: n === page ? "var(--color-gold)" : "var(--color-line)",
                  }}
                >
                  {n}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </AdminShell>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    PENDING_PAYMENT: "badge--warn",
    PAID: "badge--info",
    PREPARING: "badge--info",
    SHIPPED: "badge--info",
    DELIVERED: "badge--ok",
    CANCEL_REQUESTED: "badge--warn",
    CANCELLED: "badge--muted",
    REFUND_REQUESTED: "badge--warn",
    REFUNDED: "badge--muted",
  };
  return (
    <span className={`badge ${map[status] ?? "badge--muted"}`}>
      {STATUS_LABELS[status] ?? status}
    </span>
  );
}
