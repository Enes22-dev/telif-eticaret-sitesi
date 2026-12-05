import Link from "next/link";
import { getSession, getPublicSettings } from "@telif-eticaret/core";
import { HouseHeader } from "@/components/shop/house-header";
import { ContactForm } from "./contact-form";
import { pageMeta } from "@/lib/seo";
import { getI18n } from "@/i18n/server";

// ============================================================
//  ILETISIM SAYFASI
//
//  Form + dogrudan iletisim kanallari. Bilgiler site
//  ayarlarindan gelir; koda gomulmez.
// ============================================================

export async function generateMetadata() {
  const { t } = await getI18n();
  return pageMeta({
    title: t.footer.contact,
    description: t.contact.metaDescription,
    path: "/iletisim",
  });
}

function PhoneIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .3 1.9.6 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.1a2 2 0 0 1 2.1-.5c.9.3 1.8.5 2.8.6a2 2 0 0 1 1.7 2z" />
    </svg>
  );
}

function MailIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m2 7 10 6 10-6" />
    </svg>
  );
}

function WhatsappIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 20zm4.4-5.9c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1s-.6.8-.7.9c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.4.2-.4.6-1.2 0-.2 0-.3-.1-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3c-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6a9.4 9.4 0 0 0 3.7 3.3c1.4.5 1.9.6 2.6.5.4-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1z" />
    </svg>
  );
}

export default async function IletisimPage() {
  const [session, s, { t, href }] = await Promise.all([
    getSession(),
    getPublicSettings(),
    getI18n(),
  ]);
  const c = t.contact;

  return (
    <div className="theme theme-house relative">
      <div className="page-bg" aria-hidden="true" />

      <div className="relative z-10">
        <HouseHeader isAuthenticated={Boolean(session)} />

        <main className="mx-auto max-w-275 px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
          <header>
            <h1 className="c-section-title">{t.footer.contact}</h1>
            <div className="c-flourish" aria-hidden="true" />

            <p
              className="mt-5 max-w-152 text-sm leading-relaxed sm:text-base"
              style={{ color: "var(--c-muted)" }}
            >
              {c.intro}
            </p>
          </header>

          <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_20rem] lg:gap-14">
            <ContactForm />

            {/* ==============================================
                DOGRUDAN KANALLAR
                ============================================== */}
            <aside className="flex flex-col gap-3">
              {s.COMPANY_WHATSAPP && (
                <ChannelCard
                  icon={<WhatsappIcon />}
                  title="WhatsApp"
                  value={s.COMPANY_WHATSAPP}
                  href={`https://wa.me/${s.COMPANY_WHATSAPP.replace(/\D/g, "")}`}
                  external
                />
              )}

              {s.COMPANY_PHONE && (
                <ChannelCard
                  icon={<PhoneIcon />}
                  title={t.fields.phone}
                  value={s.COMPANY_PHONE}
                  href={`tel:${s.COMPANY_PHONE.replace(/\s/g, "")}`}
                />
              )}

              {s.COMPANY_EMAIL && (
                <ChannelCard
                  icon={<MailIcon />}
                  title={t.fields.email}
                  value={s.COMPANY_EMAIL}
                  href={`mailto:${s.COMPANY_EMAIL}`}
                />
              )}

              {s.COMPANY_ADDRESS && (
                <div className="a-card">
                  <p className="field__label">{c.address}</p>
                  <p
                    className="mt-2 text-sm leading-relaxed"
                    style={{ color: "var(--c-muted)" }}
                  >
                    {s.COMPANY_ADDRESS}
                  </p>
                </div>
              )}

              <div className="a-card">
                <p className="field__label">{c.faq}</p>
                <nav className="mt-3 flex flex-col gap-1">
                  <Link href={href("/kargo-teslimat")} className="a-nav__link">
                    {t.footer.shipping}
                  </Link>
                  <Link href={href("/iade-degisim")} className="a-nav__link">
                    {t.footer.returns}
                  </Link>
                  <Link href={href("/siparis-takip")} className="a-nav__link">
                    {t.footer.orderTracking}
                  </Link>
                </nav>
              </div>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}

function ChannelCard({
  icon,
  title,
  value,
  href,
  external,
}: {
  icon: React.ReactNode;
  title: string;
  value: string;
  href: string;
  external?: boolean;
}) {
  return (
    <a
      href={href}
      className="a-card flex items-center gap-4 no-underline"
      target={external ? "_blank" : undefined}
      // MADDE 28 — noopener: acilan sayfa window.opener
      // uzerinden bizi yonlendiremez.
      rel={external ? "noopener noreferrer" : undefined}
    >
      <span
        className="flex h-10 w-10 flex-none items-center justify-center rounded-full"
        style={{
          background: "color-mix(in srgb, var(--c-accent) 14%, transparent)",
          color: "var(--c-accent)",
        }}
      >
        {icon}
      </span>

      <span className="min-w-0">
        <span className="block text-sm" style={{ color: "var(--c-ink)" }}>
          {title}
        </span>
        <span
          className="block truncate text-xs"
          style={{ color: "var(--c-muted)" }}
        >
          {value}
        </span>
      </span>
    </a>
  );
}