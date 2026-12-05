import type { Metadata } from "next";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { listPopups } from "./actions";
import { PopupManager } from "./popup-manager";

// ============================================================
//  TANITIM PENCERESI (POPUP) — YONETIM SAYFASI
//
//  Guvenlik: guardAdminPage + listPopups icindeki requireAdmin.
//  Sayfa korumasi TEK BASINA yeterli sayilmaz (MADDE 1.2).
// ============================================================

export const metadata: Metadata = { title: "Tanıtım Penceresi" };

// Yeni/duzenlenen pencere aninda listede gorunmeli.
export const dynamic = "force-dynamic";

export default async function PopupPage() {
  await guardAdminPage();

  const popups = await listPopups();

  return (
    <AdminShell>
      <div className="flex flex-col gap-5">
        <div>
          <h1 className="text-base" style={{ color: "var(--color-text)" }}>
            Tanıtım Penceresi
          </h1>
          <p
            className="text-[0.6875rem]"
            style={{ color: "var(--color-faint)" }}
          >
            Ana sayfaya girenlere gösterilen açılır pencere. Ziyaretçiye oturum
            başına bir kez gösterilir.
          </p>
        </div>

        <PopupManager popups={popups} />
      </div>
    </AdminShell>
  );
}
