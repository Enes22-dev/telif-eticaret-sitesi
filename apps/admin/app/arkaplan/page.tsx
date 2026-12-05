import type { Metadata } from "next";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { readBackground } from "./actions";
import { BackgroundForm } from "./background-form";

// ============================================================
//  ARKA PLAN — giris ekraninin zemini
//
//  Musteri siteye girdiginde kartlarin arkasinda gorunen
//  gorsel. Adres SiteSetting'de tutulur; koda gomulu degil,
//  panelden degistirilebilir.
//
//  Guvenlik: guardAdminPage + readBackground icindeki
//  requireAdmin. Kaydetme sirasinda adres imageUrlSchema ile
//  dogrulanir — yalnizca kendi medya alanimiz kabul edilir.
// ============================================================

export const metadata: Metadata = { title: "Arka plan" };

// Degisiklik hemen gorunsun; onbellekten eski gorsel gelmesin.
export const dynamic = "force-dynamic";

export default async function BackgroundPage() {
  await guardAdminPage();

  const { current, isDefault } = await readBackground();

  return (
    <AdminShell>
      <div className="stack" style={{ maxWidth: "44rem" }}>
        <div className="page-head">
          <div>
            <h1 className="page-title">Arka plan</h1>
            <p className="page-sub">
              Müşteri siteye girdiğinde kartların arkasında görünen görsel
            </p>
          </div>
        </div>

        <BackgroundForm current={current} isDefault={isDefault} />
      </div>
    </AdminShell>
  );
}
