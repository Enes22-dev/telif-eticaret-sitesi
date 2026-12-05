import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { LanguageSwitcher } from "@/components/language-switcher";

// ============================================================
//  KOLEKSIYON BASLIGI
//
//  MADDE 10 — Giris durumu arayuzu degistirir ama guvenlik
//  saglamaz. Gercek koruma her istekte sunucuda yapilir.
//
//  Sepet TUM koleksiyonlarda ORTAK: TELIF_ETICARET'ten eklenen urun
//  demo-klasik sayfasinda da sepette gorunur. Tek Cart kaydi,
//  tek oturum.
//
//  Arama BILINCLI OLARAK YOK — arkasinda islev olmayan
//  bir buton kullaniciyi yanıltır. Arama yazildiginda eklenecek.
// ============================================================

function HomeIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 10.5 12 3l9 7.5" />
      <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5" />
      <path d="M9.5 21v-6h5v6" />
    </svg>
  );
}

function HeartIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1L12 21l7.7-7.7 1.1-1a5.5 5.5 0 0 0 0-7.8z" />
    </svg>
  );
}

function UserIcon() {
  return (
    <svg
      width="19"
      height="19"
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

function CartIcon() {
  return (
    <svg
      width="19"
      height="19"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="9" cy="20" r="1.4" />
      <circle cx="18" cy="20" r="1.4" />
      <path d="M2 3h2.5l2.2 11.2a2 2 0 0 0 2 1.6h7.9a2 2 0 0 0 2-1.6L21 7H5.6" />
    </svg>
  );
}

export async function CollectionHeader({
  brandName,
  /** Koleksiyon slug'i — urunler baglantisi icin. */
  slug,
  isAuthenticated,
  cartCount = 0,
  brandHref,
}: {
  brandName: string;
  slug: string;
  isAuthenticated: boolean;
  cartCount?: number;
  /**
   * Marka basligina tiklaninca gidilecek adres.
   *
   * Varsayilan `/koleksiyon/<slug>` — bes gercek koleksiyon
   * (TELIF_ETICARET/demo-sade/demo-klasik/demo-modern/...) icin DB'de karsiligi var.
   *
   * ATOLYE bir Collection KAYDI DEGIL, ayri bir tasarim araci;
   * `/koleksiyon/atolye` diye bir sayfa yok ve tiklayinca 404'e
   * dusuyordu. Boyle sayfalarda `null` verilir — baslik duz
   * metin olarak kalir, tiklanamaz.
   */
  brandHref?: string | null;
}) {
  const { t, href } = await getI18n();

  const resolvedBrandHref =
    brandHref === undefined ? href(`/koleksiyon/${slug}`) : brandHref && href(brandHref);
  return (
    <header className="c-header">
      <div className="mx-auto flex max-w-350 items-center justify-between gap-3 px-4 py-4 sm:px-6 lg:px-8">
        {/* ----------------------------------------------------
            SOL: koleksiyon secimine donus + urunler
            ---------------------------------------------------- */}
        <div className="flex flex-1 items-center justify-start gap-1 sm:gap-2">
          <Link
            href={href("/")}
            className="c-iconbtn"
            aria-label={t.header.backToCollections}
            title={t.header.collectionSelection}
          >
            <HomeIcon />
          </Link>

          {/*
            Urunlere dogrudan erisim.
            Bu olmadan musteri urun listesine ancak sayfayi
            kaydirip "Tumunu gor" bularak ulasabiliyordu.
            Mobilde gizli — yer yok, sayfada zaten buton var.
          */}
        </div>

        {/* ----------------------------------------------------
            ORTA: marka
            ---------------------------------------------------- */}
        {resolvedBrandHref ? (
          <Link
            href={resolvedBrandHref}
            className="c-wordmark text-lg sm:text-2xl lg:text-3xl"
            aria-label={t.header.brandHomeAria(brandName)}
          >
            {brandName}
          </Link>
        ) : (
          <span className="c-wordmark text-lg sm:text-2xl lg:text-3xl">
            {brandName}
          </span>
        )}

        {/* ----------------------------------------------------
            SAG: hesap, favoriler, sepet
            ---------------------------------------------------- */}
        <div className="flex flex-1 items-center justify-end gap-1 sm:gap-2">
          <div className="hidden md:block">
            <LanguageSwitcher />
          </div>
          {isAuthenticated ? (
            <>
              {/*
                Favoriler YALNIZCA girisliyken.
                Misafire gosterirsek tikladiginda giris
                sayfasina duser — bos bir yol.
              */}
              <Link
                href={href("/hesabim/favorilerim")}
                className="c-iconbtn hidden sm:inline-flex"
                aria-label={t.header.favorites}
                title={t.header.favorites}
              >
                <HeartIcon />
              </Link>

              <Link href={href("/hesabim")} className="c-iconbtn" aria-label={t.header.account}>
                <UserIcon />
              </Link>
            </>
          ) : (
            /*
              Giris yapilmamissa ikon yerine ACIK metin.
              Ikon "hesabim" demek; ziyaretcinin hesabi yok,
              ne yapmasi gerektigini yazili soylemek daha net.
            */
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Link
                href={href("/giris")}
                className="c-btn c-btn--ghost px-3! py-2! text-[0.6875rem]! sm:px-4! sm:py-2.5!"
              >
                {t.header.loginShort}
              </Link>
              <Link
                href={href("/kayit")}
                className="c-btn c-btn--solid hidden px-4! py-2.5! text-[0.6875rem]! sm:inline-flex"
              >
                {t.header.register}
              </Link>
            </div>
          )}

          <Link
            href={href("/sepet")}
            className="c-iconbtn relative"
            aria-label={t.header.cartAria(cartCount)}
          >
            <CartIcon />
            <span className="c-badge" aria-hidden="true">
              {cartCount}
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}