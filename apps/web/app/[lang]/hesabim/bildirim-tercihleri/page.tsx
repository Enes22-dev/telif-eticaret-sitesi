import type { Metadata } from "next";
import { prisma } from "@telif-eticaret/db";
import { getSession } from "@telif-eticaret/core";
import { ConsentForm } from "./consent-form";
import { getI18n } from "@/i18n/server";

// KİŞİSEL VERİ — ASLA önbelleğe alınmaz (force-dynamic)
export const dynamic = "force-dynamic";

// ============================================================
//  BILDIRIM TERCIHLERI — MADDE 7 (IYS)
//
//  Riza her zaman GERI ALINABILIR olmali. Kutular
//  varsayilan olarak kullanicinin mevcut durumunu gosterir;
//  onceden isaretli bir kutu ile riza uretilmez.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.account.nav.notifications,
    robots: { index: false, follow: false },
  };
}

export default async function BildirimTercihleriPage() {
  const session = await getSession();
  if (!session) return null;
  const { t } = await getI18n();

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      marketingEmailConsent: true,
      marketingSmsConsent: true,
      consentUpdatedAt: true,
    },
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="c-section-title">{t.account.nav.notifications}</h1>
        <div className="c-flourish" aria-hidden="true" />
      </div>

      <ConsentForm
        emailConsent={user?.marketingEmailConsent ?? false}
        smsConsent={user?.marketingSmsConsent ?? false}
        updatedAt={user?.consentUpdatedAt ?? null}
      />
    </div>
  );
}