import Link from "next/link";
import { prisma } from "@telif-eticaret/db";
import { guardAdminPage } from "@/lib/guard";
import { AdminNav } from "@/components/admin-nav";
import { ToastProvider } from "@/components/toast";

// ============================================================
//  YONETIM PANELI YERLESIMI
//
//  MADDE 1.2 — Buradaki guardAdminPage TEK BASINA yeterli
//  DEGILDIR. Her sayfa ve her action kendi requireAdmin()
//  cagrisini yapar. Layout yalnizca dogru ekrana yonlendirir.
//
//  Bir action dogrudan cagrilabilir, sayfa render'i
//  atlanabilir; guvenlik her zaman veri erisiminde saglanir.
// ============================================================

export async function AdminShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await guardAdminPage();

  /*
    Bekleyen is sayaci.

    Yonetici panele girdiginde ilk gormesi gereken sey
    "kac is bekliyor". Havale mutabakati yapilmayan
    siparis musteriyi bekletiyor; iptal/iade talebi
    cevapsiz kaliyor.
  */
  const pendingOrders = await prisma.order.count({
    where: {
      deletedAt: null,
      OR: [
        { status: "PAID" },
        { status: "CANCEL_REQUESTED" },
        { status: "REFUND_REQUESTED" },
        {
          status: "PENDING_PAYMENT",
          paymentMethod: "BANK_TRANSFER",
          bankTransferDeclaredAt: { not: null },
        },
      ],
    },
  });

  return (
    /*
      ToastProvider tum paneli sarar. Bildirimler sayfa
      agacinin DISINDA yasamali: bir server action
      revalidatePath cagirdiginda sayfa yeniden render
      edilir ve icerideki durum sifirlanirdi — "Ürün
      silindi" mesaji hic gorunmeden kaybolurdu.
    */
    <ToastProvider>
      <div className="shell">
      {/* ==================================================
          YAN MENU
          ================================================== */}
      <aside className="sidebar">
        <div
          className="flex items-center gap-2 px-3.5 py-4"
          style={{ borderBottom: "1px solid var(--color-line)" }}
        >
          <Link href="/" className="wordmark text-sm no-underline">
            TELIF_ETICARET
          </Link>
          <span
            className="text-[0.5625rem] uppercase tracking-wider"
            style={{ color: "var(--color-faint)" }}
          >
            Yönetim
          </span>
        </div>

        <AdminNav role={session.user.role} pendingOrders={pendingOrders} />
      </aside>

      {/* ==================================================
          ICERIK
          ================================================== */}
      <div className="flex min-w-0 flex-col">
        <header className="topbar">
          <div className="flex items-center justify-between gap-4 px-5 py-3">
            <div className="min-w-0">
              <p
                className="truncate text-xs"
                style={{ color: "var(--color-text)" }}
              >
                {session.user.fullName}
              </p>
              <p
                className="truncate text-[0.6875rem]"
                style={{ color: "var(--color-faint)" }}
              >
                {session.user.email}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* Rol rozeti — yetkinin ne oldugu gorunur olsun */}
              <span
                className={`badge ${
                  session.user.role === "SUPER_ADMIN"
                    ? "badge--warn"
                    : "badge--info"
                }`}
              >
                {session.user.role === "SUPER_ADMIN" ? "Süper admin" : "Admin"}
              </span>

              <a
                href={process.env.NEXT_PUBLIC_APP_URL ?? "/"}
                className="btn btn--ghost btn--sm"
                target="_blank"
                // MADDE 28 — noopener
                rel="noopener noreferrer"
              >
                Siteyi gör
              </a>
            </div>
          </div>
        </header>

          <main className="min-w-0 flex-1 p-5">{children}</main>
        </div>
      </div>
    </ToastProvider>
  );
}