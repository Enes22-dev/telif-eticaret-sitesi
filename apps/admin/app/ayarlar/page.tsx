import type { Metadata } from "next";
import { getSettings } from "./actions";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { SettingsForm } from "./settings-form";

// ============================================================
//  AYARLAR EKRANI (Madde 38)
//
//  GUvenlik: guardAdminPage + getSettings(requireAdmin).
//  Form gonderimi SettingsForm icindeki updateSettingsAction
//  ile step-up + Zod allowlist dogrulamasindan gecer.
// ============================================================

export const metadata: Metadata = { title: "Ayarlar" };

export default async function SettingsPage() {
  await guardAdminPage();
  const values = await getSettings();

  return (
    <AdminShell>
      <div className="mx-auto flex max-w-4xl flex-col gap-5">
        <div>
          <h1 className="text-lg" style={{ color: "var(--color-text)" }}>
            Ayarlar
          </h1>
          <p className="hint">
            Kargo, banka ve firma bilgileri yasal uyum için gereklidir (Madde 7).
            Hassas alanlar değiştiğinde şifre sorulur.
          </p>
        </div>

        <SettingsForm values={values} />
      </div>
    </AdminShell>
  );
}
