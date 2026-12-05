import type { Metadata } from "next";
import Link from "next/link";
import { PrivacyClient } from "./privacy-client";
import { getI18n } from "@/i18n/server";

// KİŞİSEL VERİ — ASLA önbelleğe alınmaz (force-dynamic)
export const dynamic = "force-dynamic";

// ============================================================
//  GIZLILIK — MADDE 15
//
//  KVKK haklari: veri tasinabilirligi (indirme) ve
//  silme hakki (anonimlestirme).
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.account.nav.privacy,
    robots: { index: false, follow: false },
  };
}

export default async function GizlilikPage() {
  const { t, href } = await getI18n();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="c-section-title">{t.account.nav.privacy}</h1>
        <div className="c-flourish" aria-hidden="true" />

        <p
          className="mt-4 text-sm leading-relaxed"
          style={{ color: "var(--c-muted)" }}
        >
          {`${t.privacy.intro} `}
          <Link href={href("/kvkk")} className="link-gold">
            {t.privacy.introLink}
          </Link>
          {t.privacy.introAfter}
        </p>
      </div>

      <PrivacyClient />
    </div>
  );
}