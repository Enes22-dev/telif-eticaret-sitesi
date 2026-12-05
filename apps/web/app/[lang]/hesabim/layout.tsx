import { redirect } from "next/navigation";
import { getSession } from "@telif-eticaret/core";
import { HouseHeader } from "@/components/shop/house-header";
import { AccountNav } from "@/components/account/account-nav";
import { getI18n } from "@/i18n/server";

// ============================================================
//  HESABIM YERLESIMI
//
//  MADDE 1.2 — Buradaki oturum kontrolu TEK BASINA yeterli
//  DEGILDIR. Her sayfa ve her action kendi kontrolunu
//  ayrica yapar. Layout yalnizca giris yapmamis kullaniciyi
//  erken yonlendirir; guvenlik siniri degildir.
// ============================================================

export default async function HesabimLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, { t, href }] = await Promise.all([getSession(), getI18n()]);

  if (!session) redirect(`${href("/giris")}?donus=${href("/hesabim")}`);

  return (
    <div className="theme theme-house relative">
      {/* Arka plan — cok soluk, metni bastirmiyor */}
      <div className="page-bg" aria-hidden="true" />

      <div className="relative z-10">
        <HouseHeader isAuthenticated />

        <div className="mx-auto max-w-300 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
          <div className="grid gap-8 lg:grid-cols-[15rem_1fr] lg:gap-12">
            {/* Yan menu — mobilde ustte, genis ekranda solda */}
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <div className="mb-5">
                <p className="field__label">{t.account.accountLabel}</p>
                <p
                  className="mt-1 truncate text-sm"
                  style={{ color: "var(--c-ink)" }}
                >
                  {session.user.fullName}
                </p>
                <p
                  className="truncate text-xs"
                  style={{ color: "var(--c-muted)" }}
                >
                  {session.user.email}
                </p>
              </div>

              <AccountNav />
            </aside>

            <main className="min-w-0">{children}</main>
          </div>
        </div>
      </div>
    </div>
  );
}