import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";

// ============================================================
//  TELIF_ETICARET EVI BASLIGI
//
//  Sepet, odeme ve siparis sayfalarinda kullanilir.
//  Bu sayfalar bir koleksiyona ait degildir.
//
//  Gezinme SADE: bu sayfalarda kullanicinin isi bellidir,
//  menu gostermek dikkat dagitir. Sepette gezinmeye degil,
//  odemeye yonlendiriyoruz.
// ============================================================

function HomeIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  );
}

export async function HouseHeader({
  isAuthenticated,
  /** Odeme akisinda gezinme gizlenir — dikkat dagitmasin. */
  minimal = false,
}: {
  isAuthenticated: boolean;
  minimal?: boolean;
}) {
  const { t, href } = await getI18n();

  return (
    <header className="c-header">
      <div className="mx-auto flex max-w-350 items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex flex-1 justify-start">
          {!minimal && (
            <Link
              href={href("/")}
              className="c-iconbtn"
              aria-label={t.header.backToCollections}
              title={t.header.collectionSelection}
            >
              <HomeIcon />
            </Link>
          )}
        </div>

        <Link
          href={href("/")}
          className="c-wordmark text-lg sm:text-2xl"
          aria-label={t.header.homeAria}
        >
          TELIF_ETICARET
        </Link>

        <div className="flex flex-1 items-center justify-end gap-1 sm:gap-2">
          {!minimal && (
            <div className="hidden sm:block">
              <LanguageSwitcher />
            </div>
          )}
          {!minimal &&
            (isAuthenticated ? (
              <Link href={href("/hesabim")} className="c-iconbtn" aria-label={t.header.account}>
                <UserIcon />
              </Link>
            ) : (
              <Link
                href={href("/giris")}
                className="c-btn c-btn--ghost px-3! py-2! text-[0.6875rem]! sm:px-4! sm:py-2.5!"
              >
                {t.header.loginShort}
              </Link>
            ))}
        </div>
      </div>
    </header>
  );
}