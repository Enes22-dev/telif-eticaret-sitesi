import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getOrderDetail } from "../actions";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { OrderActions } from "../order-actions";

// ============================================================
//  SIPARIS DETAY EKRANI (Madde 30)
//
//  GUvenlik (Madde 2):
//   - guardAdminPage + getOrderDetail(requireAdmin).
//   - getOrderDetail id uzunluk kontrolu; kotu id -> 404.
//   - idempotencyKey / providerPaymentId / card gibi
//     hassas alanlar SELECT'te YOK (Madde 25 — DTO).
//   - Tüm islem formlari OrderActions icinde; step-up
//     iade SUPER_ADMIN + sifre gerektirir.
// ============================================================

export const metadata: Metadata = { title: "Sipariş detayı" };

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

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await guardAdminPage();
  const { id } = await params;

  const order = await getOrderDetail(id);
  if (!order) notFound();

  const tl = (n: string | number) =>
    `₺${Number(n).toLocaleString("tr-TR", { minimumFractionDigits: 2 })}`;

  return (
    <AdminShell>
      <div className="mx-auto flex max-w-4xl flex-col gap-5">
        {/* BASLIK */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg" style={{ color: "var(--color-text)" }}>
              Sipariş {order.orderNumber}
            </h1>
            <p className="hint">
              {new Date(order.createdAt).toLocaleString("tr-TR")} · {order.statusLabel}
            </p>
          </div>
          <span className="badge badge--info">{STATUS_LABELS[order.status]}</span>
        </div>

        {/* MÜŞTERI + ADRES + FATURA */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Müşteri</h2>
            </div>
            <div className="panel-body grid gap-1.5 text-sm">
              <Row label="Ad" value={order.shipFullName || order.user.fullName} />
              <Row label="E-posta" value={order.user.email} />
              <Row label="Telefon" value={order.shipPhone || order.user.phone} />
              <Row label="Ülke" value={countryLabel(order.shipCountry)} />
              <Row
                label="Adres"
                value={`${order.shipFullAddress}, ${order.shipNeighborhood} / ${order.shipDistrict} / ${order.shipCity} ${order.shipPostalCode ?? ""}`}
              />
            </div>
          </div>

          <div className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Fatura bilgileri</h2>
            </div>
            <div className="panel-body grid gap-1.5 text-sm">
              <Row
                label="Tip"
                value={order.invoiceType === "CORPORATE" ? "Kurumsal" : "Bireysel"}
              />
              {order.invoiceTitle && <Row label="Ünvan" value={order.invoiceTitle} />}
              {order.invoiceTaxNumber && (
                <Row label="Vergi no" value={order.invoiceTaxNumber} />
              )}
              {order.invoiceTaxOffice && (
                <Row label="Vergi dairesi" value={order.invoiceTaxOffice} />
              )}
              <Row label="Fatura durumu" value={order.invoiceStatus} />
              {order.invoiceNumber && (
                <Row label="Fatura no" value={order.invoiceNumber} />
              )}
            </div>
          </div>
        </div>

        {/* URUN TABLOSU */}
        <div className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Ürünler</h2>
          </div>
          <div className="panel-body">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Ürün</th>
                    <th>SKU</th>
                    <th className="num">Birim</th>
                    <th className="num">Adet</th>
                    <th className="num">Tutar</th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((i) => (
                    <tr key={i.id}>
                      <td>
                        {i.productName}
                        {i.variantName && (
                          <span
                            className="block text-[0.6875rem]"
                            style={{ color: "var(--color-faint)" }}
                          >
                            {i.variantName}
                          </span>
                        )}
                      </td>
                      <td className="mono">{i.sku}</td>
                      <td className="num mono">{tl(i.unitPrice)}</td>
                      <td className="num">{i.quantity}</td>
                      <td className="num mono">{tl(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4} className="text-right">
                      Ara toplam
                    </td>
                    <td className="num mono">{tl(order.subtotal)}</td>
                  </tr>
                  {Number(order.discountTotal) > 0 && (
                    <tr>
                      <td colSpan={4} className="text-right" style={{ color: "var(--color-ok)" }}>
                        İndirim
                      </td>
                      <td className="num mono" style={{ color: "var(--color-ok)" }}>
                        -{tl(order.discountTotal)}
                      </td>
                    </tr>
                  )}
                  <tr>
                    <td colSpan={4} className="text-right">
                      Kargo
                    </td>
                    <td className="num mono">{tl(order.shippingFee)}</td>
                  </tr>
                  <tr className="text-sm" style={{ fontWeight: 500 }}>
                    <td colSpan={4} className="text-right">
                      Genel toplam
                    </td>
                    <td className="num mono">{tl(order.grandTotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>

        {/* ODEME */}
        <div className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Ödeme bilgisi</h2>
          </div>
          <div className="panel-body grid gap-1.5 text-sm">
            <Row label="Yöntem" value={order.paymentMethod === "BANK_TRANSFER" ? "Havale/EFT" : "Kart (iyzico 3D)"} />
            <Row label="Ödeme durumu" value={order.paymentStatus} />
            {order.payments.map((p) => (
              <Row
                key={p.id}
                label={`Ödeme ${p.provider}`}
                value={`${tl(p.amount)} · ${p.status}${p.lastFourDigits ? ` · ****${p.lastFourDigits}` : ""}${p.installment ? ` · ${p.installment} taksit` : ""}`}
              />
            ))}
            {order.bankTransferDeclaredAt && (
              <Row
                label="Havale beyanı"
                value={new Date(order.bankTransferDeclaredAt).toLocaleString("tr-TR") + (order.bankTransferConfirmedAt ? " (onaylandı)" : " (bekliyor)")}
              />
            )}
            {order.refunds.length > 0 && (
              <Row
                label="İadeler"
                value={order.refunds
                  .map((r) => `${tl(r.amount)} — ${r.approvedAt ? "onaylandı" : "talep"}`)
                  .join(", ")}
              />
            )}
          </div>
        </div>

        {/* ISLEM FORMLARI (durum/kargo/havale/iade/reddet) */}
        <OrderActions
          order={{
            id: order.id,
            status: order.status,
            paymentMethod: order.paymentMethod,
            allowedTransitions: order.allowedTransitions,
          }}
        />

        {/* OLAY GEC MISI */}
        <div className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Olay geçmişi</h2>
          </div>
          <div className="panel-body">
            {order.events.length === 0 ? (
              <p className="empty">Kayıt yok.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {order.events.map((e) => (
                  <li
                    key={e.id}
                    className="flex flex-wrap items-baseline gap-2 border-b"
                    style={{ borderColor: "var(--color-line)", paddingBottom: "0.5rem" }}
                  >
                    <span className="mono text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
                      {new Date(e.createdAt).toLocaleString("tr-TR")}
                    </span>
                    <span className="text-sm">
                      {e.fromStatus ? `${STATUS_LABELS[e.fromStatus] ?? e.fromStatus} → ` : ""}
                      <strong>{STATUS_LABELS[e.toStatus] ?? e.toStatus}</strong>
                    </span>
                    {e.note && (
                      <span className="text-[0.8125rem]" style={{ color: "var(--color-dim)" }}>
                        — {e.note}
                      </span>
                    )}
                    {e.emailSentAt && (
                      <span className="badge badge--ok" style={{ marginLeft: "auto" }}>
                        E-posta gönderildi
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

/** "DE" → "Almanya (DE)". Yurt disi teslimat acik. */
function countryLabel(iso2: string): string {
  try {
    const name = new Intl.DisplayNames(["tr"], { type: "region" }).of(iso2);
    if (name && name !== iso2) return `${name} (${iso2})`;
  } catch {
    // gecersiz kod — oldugu gibi goster
  }
  return iso2;
}

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex justify-between gap-3">
      <span style={{ color: "var(--color-faint)", fontSize: "0.75rem" }}>{label}</span>
      <span style={{ color: "var(--color-text)", textAlign: "right" }}>{value ?? "—"}</span>
    </div>
  );
}
