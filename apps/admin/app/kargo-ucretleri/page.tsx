import type { Metadata } from "next";
import Link from "next/link";
import { countryOptions } from "@telif-eticaret/core";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { listShippingRatesForAdmin } from "./actions";
import { ShippingRatesManager } from "./shipping-rates-manager";

// ============================================================
//  KARGO UCRETLERI — ULKEYE GORE
//
//  Guvenlik: guardAdminPage + listShippingRatesForAdmin
//  icindeki requireAdmin (MADDE 1.2).
// ============================================================

export const metadata: Metadata = { title: "Kargo Ücretleri" };
export const dynamic = "force-dynamic";

function tl(v: string | null): string {
  return v ? `₺${Number(v).toLocaleString("tr-TR", { minimumFractionDigits: 2 })}` : "—";
}

export default async function KargoUcretleriPage() {
  await guardAdminPage();

  const { domestic, rates } = await listShippingRatesForAdmin();
  // Ulke adlari sunucuda (Turkce) — istemci/sunucu ICU farki
  // hidrasyon uyusmazligi dogurmasin. Turkiye listeden cikar.
  const countries = countryOptions("tr-TR").filter((c) => c.iso2 !== "TR");

  return (
    <AdminShell>
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="text-base" style={{ color: "var(--color-text)" }}>
            Kargo Ücretleri
          </h1>
          <p className="text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
            Ücret teslimat adresinin ülkesine göre hesaplanır. Önce ülkeye özel
            ücret, yoksa &quot;Genel yurt dışı kargo ücreti&quot;, o da yoksa Türkiye
            ücreti uygulanır.
          </p>
        </div>

        <section className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Türkiye</h2>
            <Link href="/ayarlar" className="btn btn--ghost btn--sm">
              Ayarlar&apos;da değiştir
            </Link>
          </div>
          <div className="panel-body grid gap-1.5 text-sm">
            <div className="flex justify-between gap-3">
              <span style={{ color: "var(--color-faint)" }}>Kargo ücreti</span>
              <span>{tl(domestic.fee)}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span style={{ color: "var(--color-faint)" }}>Ücretsiz kargo eşiği</span>
              <span>{tl(domestic.threshold)}</span>
            </div>
          </div>
        </section>

        <ShippingRatesManager rates={rates} countries={countries} />
      </div>
    </AdminShell>
  );
}
