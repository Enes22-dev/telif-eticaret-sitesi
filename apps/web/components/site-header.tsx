import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";

// ============================================================
//  SITE BASLIGI
//
//  MADDE 10 — Giris durumu yalnizca ARAYUZU degistirir.
//  Guvenlik her istekte sunucuda saglanir; burada gorunen
//  ikon veya buton hicbir yetki tasimaz.
// ============================================================

function UserIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

function UserPlusIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M19 8v6M22 11h-6" />
    </svg>
  );
}

export async function SiteHeader({
  showWordmark = true,
  isAuthenticated = false,
}: {
  /**
   * Giris kapisi sayfasinda KAPATILIR — marka zaten
   * kartlarin uzerinde. Diger sayfalarda acik kalir.
   */
  showWordmark?: boolean;
  /**
   * Girisliyse tek "Hesabım" butonu gosterilir.
   * Misafire iki ayri buton: ne yapmasi gerektigi acik olsun.
   */
  isAuthenticated?: boolean;
}) {
  const { t, href } = await getI18n();

  return (
    <header className="relative z-20">
      <div
        className={`mx-auto flex max-w-[1600px] items-center gap-4 px-5 py-5 sm:px-8 lg:px-12 ${
          showWordmark ? "justify-between" : "justify-end"
        }`}
      >
        {showWordmark && (
          <Link
            href={href("/")}
            className="wordmark text-lg no-underline transition-opacity hover:opacity-80 sm:text-xl"
            style={{ color: "var(--color-gold-light)" }}
            aria-label={t.header.homeAria}
          >
            TELIF_ETICARET
          </Link>
        )}

        <nav className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher tone="dark" />

          {isAuthenticated ? (
            <Link
              href={href("/hesabim")}
              className="btn btn--ink-outline px-4! py-2.5! sm:px-6! sm:py-3!"
              aria-label={t.header.account}
            >
              <UserIcon />
              <span className="hidden sm:inline">{t.header.account}</span>
            </Link>
          ) : (
            <>
              <Link
                href={href("/giris")}
                className="btn btn--ink-outline px-4! py-2.5! sm:px-7! sm:py-3!"
              >
                <UserIcon />
                <span className="hidden sm:inline">{t.header.login}</span>
                <span className="sm:hidden">{t.header.loginShort}</span>
              </Link>

              <Link
                href={href("/kayit")}
                className="btn btn--ink px-4! py-2.5! sm:px-7! sm:py-3!"
              >
                <UserPlusIcon />
                <span className="hidden sm:inline">{t.header.register}</span>
                <span className="sm:hidden">{t.header.registerShort}</span>
              </Link>
            </>
          )}
        </nav>
      </div>

      <div className="h-px w-full" style={{ background: "rgba(10,9,8,0.12)" }} />
    </header>
  );
}