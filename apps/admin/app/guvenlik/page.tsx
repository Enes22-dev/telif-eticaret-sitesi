import type { Metadata } from "next";
import { prisma } from "@telif-eticaret/db";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { RegenerateBackupCodes } from "./regenerate-form";

// ============================================================
//  YONETICI GUVENLIGI
//
//  MADDE 3 — Yonetici hesaplarinda 2FA ZORUNLU ve KAPATILAMAZ.
//  Bu sayfa yalnizca yedek kod yenilemek icindir: kodlar
//  tukenirse veya kaybolursa admin'in tek cikisi budur
//  (disableTotpAction admin'e kapali).
// ============================================================

export const metadata: Metadata = { title: "Güvenlik" };
export const dynamic = "force-dynamic";

export default async function AdminSecurityPage() {
  const session = await guardAdminPage();

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { twoFactorBackupCodes: true },
  });

  return (
    <AdminShell>
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="text-base" style={{ color: "var(--color-text)" }}>
            Güvenlik
          </h1>
          <p
            className="text-[0.6875rem]"
            style={{ color: "var(--color-faint)" }}
          >
            İki adımlı doğrulama yönetim hesaplarında zorunludur ve kapatılamaz.
          </p>
        </div>

        <RegenerateBackupCodes
          remaining={user?.twoFactorBackupCodes.length ?? 0}
        />
      </div>
    </AdminShell>
  );
}
