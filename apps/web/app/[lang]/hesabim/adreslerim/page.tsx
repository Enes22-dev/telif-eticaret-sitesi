import type { Metadata } from "next";
import { listMyAddresses } from "../actions";
import { AddressManager } from "./address-manager";
import { getI18n } from "@/i18n/server";
import { countryOptions } from "@/lib/country-codes";

// KİŞİSEL VERİ — ASLA önbelleğe alınmaz (force-dynamic)
export const dynamic = "force-dynamic";

// ============================================================
//  ADRESLERIM
//
//  MADDE 1.3 — listMyAddresses userId ile filtreleniyor.
//  MADDE 16.2 — En fazla 20 adres; sinir sunucuda.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.account.nav.addresses,
    robots: { index: false, follow: false },
  };
}

export default async function AdreslerimPage() {
  const [addresses, { t, intl }] = await Promise.all([listMyAddresses(), getI18n()]);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="c-section-title">{t.account.nav.addresses}</h1>
        <div className="c-flourish" aria-hidden="true" />
      </div>

      <AddressManager addresses={addresses} countries={countryOptions(intl)} />
    </div>
  );
}