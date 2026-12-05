import type { Metadata } from "next";
import Link from "next/link";
import {
  getDashboardMetrics,
  getLowStockVariants,
  getTopProducts,
  getSalesSeries,
} from "./kuponlar/actions";
import { getSecuritySummary } from "./loglar/actions";
import { AdminShell } from "@/components/admin-shell";
import { SalesChart } from "@/components/sales-chart";
import { guardAdminPage } from "@/lib/guard";

// ============================================================
//  YONETIM PANELI — GENEL BAKIS
//
//  Ust sirada BEKLEYEN ISLER: yoneticinin bugun yapmasi
//  gereken seyler. Ciro rakamlari altta — bilmek guzel
//  ama eylem gerektirmiyor.
//
//  Panel acildiginda ilk goz "ne yapmam lazim" sorusunun
//  cevabina takilmali.
// ============================================================

export const metadata: Metadata = { title: "Genel bakış" };
  

export default async function DashboardPage() {
  const [metrics, lowStock, topProducts, series, security] = await Promise.all([
    getDashboardMetrics(),
    getLowStockVariants(5),
    getTopProducts(30),
    getSalesSeries(14),
    getSecuritySummary(),
    await guardAdminPage(),
  ]);

  const hasWork = metrics.pendingBankTransfers > 0 || metrics.needsAction > 0;

  return (
    <AdminShell>
      <div className="flex flex-col gap-5">
        {/* ==================================================
            BEKLEYEN ISLER
            ================================================== */}
        {hasWork && (
          <section aria-labelledby="bekleyen">
            <h2 id="bekleyen" className="sr-only">
              Bekleyen işler
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              {metrics.pendingBankTransfers > 0 && (
                <ActionCard
                  count={metrics.pendingBankTransfers}
                  label="Havale mutabakatı bekliyor"
                  hint="Müşteri ödeme yaptığını bildirdi. Banka hesabını kontrol edip onaylayın."
                  href="/siparisler?durum=PENDING_PAYMENT"
                  tone="warn"
                />
              )}

              {metrics.needsAction > 0 && (
                <ActionCard
                  count={metrics.needsAction}
                  label="İşlem bekleyen sipariş"
                  hint="Hazırlanmayı bekleyen siparişler ve cevaplanmamış iptal/iade talepleri."
                  href="/siparisler"
                  tone="info"
                />
              )}
            </div>
          </section>
        )}

        {/* ==================================================
            METRIKLER
            ================================================== */}
        <section aria-labelledby="metrikler">
          <h2 id="metrikler" className="sr-only">
            Satış özeti
          </h2>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Bugün sipariş" value={String(metrics.today.orders)} />
            <Stat label="Bugün ciro" value={`₺${metrics.today.revenue}`} />
            <Stat label="Bu ay sipariş" value={String(metrics.month.orders)} />
            <Stat label="Bu ay ciro" value={`₺${metrics.month.revenue}`} />
          </div>

          <p className="mt-2 text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
            Ciro rakamlarına iptal ve iade edilen siparişler dâhil değildir.
          </p>
        </section>

        {/* ==================================================
            SATIS GRAFIGI
            ================================================== */}
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Son 14 gün</h2>
            <span className="text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
              {metrics.totalCustomers} kayıtlı müşteri
            </span>
          </div>

          <div className="panel-body">
            <SalesChart series={series} />
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* ================================================
              DUSUK STOK
              ================================================ */}
          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Stoğu azalanlar</h2>
              <Link href="/urunler" className="link">
                Ürünler
              </Link>
            </div>

            {lowStock.length === 0 ? (
              <p className="empty">Stok sorunu görünmüyor.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Ürün</th>
                      <th>SKU</th>
                      <th className="num">Stok</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lowStock.map((variant) => (
                      <tr key={variant.id}>
                        <td>
                          <Link
                            href={`/urunler/${variant.product.id}`}
                            className="no-underline"
                            style={{ color: "var(--color-text)" }}
                          >
                            {variant.product.name}
                          </Link>
                          <span
                            className="block text-[0.6875rem]"
                            style={{ color: "var(--color-faint)" }}
                          >
                            {variant.name}
                          </span>
                        </td>
                        <td className="mono">{variant.sku}</td>
                        <td className="num">
                          <span
                            className={`badge ${
                              variant.stock === 0
                                ? "badge--danger"
                                : "badge--warn"
                            }`}
                          >
                            {variant.stock}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* ================================================
              COK SATANLAR
              ================================================ */}
          <section className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Çok satanlar · 30 gün</h2>
            </div>

            {topProducts.length === 0 ? (
              <p className="empty">Henüz satış kaydı yok.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Ürün</th>
                      <th className="num">Adet</th>
                      <th className="num">Ciro</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topProducts.map((item) => (
                      <tr key={item.productName}>
                        <td>{item.productName}</td>
                        <td className="num">{item.quantity}</td>
                        <td className="num">₺{item.revenue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* ==================================================
            GUVENLIK OZETI

            MADDE 5.2 — Bu sayilar bir erken uyari
            mekanizmasi. Normalde gunde 3-5 olan basarisiz
            giris sayisinin 400'e cikmasi kaba kuvvet
            saldirisinin isaretidir.
            ================================================== */}
        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Güvenlik · son 24 saat</h2>
            <Link href="/loglar" className="link">
              Tüm kayıtlar
            </Link>
          </div>

          <div className="panel-body">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <SecurityStat
                label="Başarısız giriş"
                value={security.failedLogins}
                threshold={50}
              />
              <SecurityStat
                label="Hesap kilidi"
                value={security.lockouts}
                threshold={5}
              />
              <SecurityStat
                label="Yetkisiz erişim"
                value={security.unauthorized}
                threshold={1}
              />
              <SecurityStat
                label="Hız sınırı"
                value={security.rateLimits}
                threshold={20}
              />
              <SecurityStat
                label="2FA hatası"
                value={security.twoFactorFails}
                threshold={10}
              />
            </div>
          </div>
        </section>
      </div>
    </AdminShell>
  );
}

// ============================================================
//  BILESENLER
// ============================================================

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="panel p-3.5">
      <p className="label">{label}</p>
      <p
        className="mt-1.5 text-xl"
        style={{ color: "var(--color-text)", fontVariantNumeric: "tabular-nums" }}
      >
        {value}
      </p>
    </div>
  );
}

function ActionCard({
  count,
  label,
  hint,
  href,
  tone,
}: {
  count: number;
  label: string;
  hint: string;
  href: string;
  tone: "warn" | "info";
}) {
  const color =
    tone === "warn" ? "var(--color-warn)" : "var(--color-info)";

  return (
    <Link
      href={href}
      className="panel block p-4 no-underline"
      style={{
        borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
        background: `color-mix(in srgb, ${color} 8%, var(--color-panel))`,
      }}
    >
      <div className="flex items-start gap-3">
        <span
          className="flex h-8 w-8 flex-none items-center justify-center rounded text-sm"
          style={{
            background: `color-mix(in srgb, ${color} 25%, transparent)`,
            color: tone === "warn" ? "var(--color-warn)" : "var(--color-info)",
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {count}
        </span>

        <div className="min-w-0">
          <p className="text-xs" style={{ color: "var(--color-text)" }}>
            {label}
          </p>
          <p
            className="mt-1 text-[0.6875rem] leading-relaxed"
            style={{ color: "var(--color-dim)" }}
          >
            {hint}
          </p>
        </div>
      </div>
    </Link>
  );
}

function SecurityStat({
  label,
  value,
  threshold,
}: {
  label: string;
  value: number;
  /** Bu sayinin ustunde uyari tonuna gecer. */
  threshold: number;
}) {
  const alert = value >= threshold;

  return (
    <div>
      <p className="label">{label}</p>
      <p
        className="mt-1 text-lg"
        style={{
          color: alert ? "var(--color-danger)" : "var(--color-text)",
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {value}
      </p>
    </div>
  );
}