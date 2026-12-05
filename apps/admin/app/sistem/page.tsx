import type { Metadata } from "next";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { WebpConverter } from "./webp-converter";

export const metadata: Metadata = { title: "Sistem Araçları" };

export default async function SistemPage() {
  await guardAdminPage();

  return (
    <AdminShell>
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="text-base" style={{ color: "var(--color-text)" }}>
            Sistem Araçları
          </h1>
          <p className="text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
            Yardımcı araçlar.
          </p>
        </div>

        <WebpConverter />
      </div>
    </AdminShell>
  );
}