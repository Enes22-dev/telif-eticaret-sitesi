import type { Metadata } from "next";
import { prisma } from "@telif-eticaret/db";
import { getSession } from "@telif-eticaret/core";
import { getActiveSessions } from "./actions";
import { PasswordSection } from "./password-section";
import { TwoFactorSection } from "./two-factor-section";
import { SessionsSection } from "./sessions-section";
import { EmailSection } from "./email-section";
import { getI18n } from "@/i18n/server";

// KİŞİSEL VERİ — ASLA önbelleğe alınmaz (force-dynamic)
export const dynamic = "force-dynamic";

// ============================================================
//  GUVENLIK SAYFASI
//
//  Dort bagimsiz bolum. Her biri kendi action'ini cagirir
//  ve kendi hata durumunu tutar — biri patlarsa digerleri
//  calismaya devam eder.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.account.nav.security,
    robots: { index: false, follow: false },
  };
}

export default async function GuvenlikPage() {
  const session = await getSession();
  if (!session) return null;

  const [user, sessions] = await Promise.all([
    prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        email: true,
        twoFactorEnabled: true,
        twoFactorBackupCodes: true,
        role: true,
      },
    }),
    getActiveSessions(),
  ]);
  const { t } = await getI18n();

  if (!user) return null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="c-section-title">{t.account.nav.security}</h1>
        <div className="c-flourish" aria-hidden="true" />
      </div>

      <PasswordSection />

      <TwoFactorSection
        enabled={user.twoFactorEnabled}
        backupCodeCount={user.twoFactorBackupCodes.length}
        // MADDE 3 — Yonetici hesaplarinda 2FA kapatilamaz.
        // Arayuz butonu gizler; sunucu ayrica reddeder.
        canDisable={user.role === "USER"}
      />

      <SessionsSection sessions={sessions} />

      <EmailSection currentEmail={user.email} />
    </div>
  );
}