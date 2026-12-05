import { getSession } from "@telif-eticaret/core";
import { HouseHeader } from "@/components/shop/house-header";
import { TrackForm } from "./track-form";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";

// ============================================================
//  SIPARIS TAKIP SAYFASI
//
//  Uyeliksiz erisilebilir. Rate limit ve tek tip hata
//  mesaji trackOrderAction icinde uygulaniyor (MADDE 16.1).
// ============================================================

export async function generateMetadata() {
  const { t } = await getI18n();
  return pageMeta({
    title: t.track.title,
    description: t.track.metaDescription,
    path: "/siparis-takip",
  });
}

export default async function SiparisTakipPage() {
  const [session, { t }] = await Promise.all([getSession(), getI18n()]);

  return (
    <div className="theme theme-house relative">
      <div className="page-bg" aria-hidden="true" />

      <div className="relative z-10">
        <HouseHeader isAuthenticated={Boolean(session)} />

        <main className="mx-auto max-w-350 px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
          <div className="text-center">
            <h1 className="c-section-title">{t.track.title}</h1>
            <div className="c-flourish mx-auto w-fit" aria-hidden="true" />

            <p
              className="mx-auto mt-5 max-w-md text-sm leading-relaxed"
              style={{ color: "var(--c-muted)" }}
            >
              {t.track.intro}
            </p>
          </div>

          <div className="mt-10">
            <TrackForm />
          </div>
        </main>
      </div>
    </div>
  );
}