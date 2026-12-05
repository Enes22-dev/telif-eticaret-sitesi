import Link from "next/link";
import { getPublicSettings } from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";
import type { Dictionary } from "@/i18n/dictionaries/tr";

// ============================================================
//  KOLEKSIYON ALT BILGISI
//
//  MADDE 7 — Yasal baglantilar burada bulunmak ZORUNDA:
//  KVKK, mesafeli satis, gizlilik, iade, cerez politikasi.
//  Ayrica satici bilgileri.
//
//  Yasal zorunlulugu OLMAYAN sayfalar (SSS, garanti
//  kosullari, kullanim kilavuzu) BILINCLI OLARAK YOK —
//  icerigi olmayan baglanti kullaniciyi bos sayfaya
//  goturur ve guveni zedeler.
//
//  Sosyal medya adresleri site ayarlarindan gelir; bir alan
//  bos ise o ikon hic gorunmez. Koda gomulu placeholder
//  ("instagram.com") YOK.
// ============================================================

function InstagramIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M14 8.5V7c0-.8.2-1.2 1.4-1.2H17V3h-2.5C11.6 3 10.5 4.5 10.5 6.8v1.7H8.5V12h2v9h3.5v-9h2.4l.4-3.5H14z" />
    </svg>
  );
}

function WhatsappIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M12 2a10 10 0 0 0-8.6 15L2 22l5.2-1.4A10 10 0 1 0 12 2zm0 18a8 8 0 0 1-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1 1 12 20zm4.4-5.9c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1s-.6.8-.7.9c-.1.2-.3.2-.5.1a6.5 6.5 0 0 1-3.2-2.8c-.2-.4.2-.4.6-1.2 0-.2 0-.3-.1-.4l-.7-1.6c-.2-.4-.4-.4-.5-.4h-.5a1 1 0 0 0-.7.3c-.3.3-.9.9-.9 2.1s.9 2.4 1 2.6a9.4 9.4 0 0 0 3.7 3.3c1.4.5 1.9.6 2.6.5.4-.1 1.4-.6 1.6-1.1.2-.6.2-1 .1-1.1z" />
    </svg>
  );
}

function footerLinks(f: Dictionary["footer"]) {
  return {
    hizli: [
      { label: f.home, href: "/" },
      { label: f.contact, href: "/iletisim" },
      { label: f.about, href: "/hakkimizda" },
    ],
    musteri: [
      { label: f.orderTracking, href: "/siparis-takip" },
      { label: f.shipping, href: "/kargo-teslimat" },
      { label: f.returns, href: "/iade-degisim" },
    ],
    bilgi: [
      { label: f.privacy, href: "/gizlilik" },
      { label: f.kvkk, href: "/kvkk" },
      { label: f.distanceSales, href: "/mesafeli-satis-sozlesmesi" },
      { label: f.cookiePolicy, href: "/cerez-politikasi" },
      { label: f.sellerInfo, href: "/satici-bilgileri" },
    ],
  };
}

export async function CollectionFooter({
  brandName,
  tagline,
}: {
  brandName: string;
  tagline?: string | null;
}) {
  const [s, { t, href }] = await Promise.all([getPublicSettings(), getI18n()]);
  const links = footerLinks(t.footer);

  const whatsappDigits = (s.COMPANY_WHATSAPP ?? "").replace(/\D/g, "");
  const socials = [
    s.COMPANY_INSTAGRAM && {
      label: "Instagram",
      href: s.COMPANY_INSTAGRAM,
      icon: <InstagramIcon />,
    },
    s.COMPANY_FACEBOOK && {
      label: "Facebook",
      href: s.COMPANY_FACEBOOK,
      icon: <FacebookIcon />,
    },
    whatsappDigits && {
      label: "WhatsApp",
      href: `https://wa.me/${whatsappDigits}`,
      icon: <WhatsappIcon />,
    },
  ].filter(Boolean) as { label: string; href: string; icon: React.ReactNode }[];

  return (
    <footer className="c-footer mt-16 sm:mt-20">
      <div className="mx-auto max-w-350 px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {/* Marka */}
          <div className="lg:col-span-1">
            <span className="c-wordmark text-lg" style={{ color: "var(--c-ink)" }}>
              {brandName}
            </span>

            <div className="c-flourish" aria-hidden="true" />

            {tagline && (
              <p
                className="mt-4 text-[0.8125rem] leading-relaxed"
                style={{ color: "var(--c-muted)" }}
              >
                {tagline}
              </p>
            )}

            {socials.length > 0 && (
              <div className="mt-6 flex items-center gap-2.5">
                {socials.map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    className="c-social"
                    aria-label={social.label}
                    target="_blank"
                    // MADDE 28 — noopener: acilan sayfa
                    // window.opener uzerinden bizi yonlendiremez.
                    rel="noopener noreferrer"
                  >
                    {social.icon}
                  </a>
                ))}
              </div>
            )}
          </div>

          <FooterColumn title={t.footer.quickAccess} links={links.hizli} href={href} />
          <FooterColumn title={t.footer.customerService} links={links.musteri} href={href} />
          <FooterColumn title={t.footer.info} links={links.bilgi} href={href} />
        </div>

        {/* Alt seri */}
        <div
          className="mt-12 flex flex-col items-center gap-3 border-t pt-7 text-center"
          style={{ borderColor: "var(--c-line)" }}
        >
          <div className="c-flourish" aria-hidden="true" />

          <p className="text-xs" style={{ color: "var(--c-muted)" }}>
            {t.footer.copyright(new Date().getFullYear(), brandName)}
          </p>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
  href,
}: {
  title: string;
  links: { label: string; href: string }[];
  href: (path: string) => string;
}) {
  return (
    <div>
      <h3 className="c-footer__title">{title}</h3>
      <nav className="mt-4">
        {links.map((link) => (
          <Link key={link.href} href={href(link.href)} className="c-footer__link">
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
