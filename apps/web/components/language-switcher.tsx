import Link from "next/link";
import {
  LOCALE_LABELS,
  LOCALE_NAMES,
  SUPPORTED_LOCALES,
  localizedPath,
} from "@/i18n/config";
import { getCanonicalPath, getI18n } from "@/i18n/server";

// ============================================================
//  DIL SECICI
//
//  Her secenek GERCEK BIR BAGLANTI: ayni sayfanin diger dildeki
//  adresine gider (/urun/x -> /en/urun/x). Cerez, JS ya da
//  otomatik yonlendirme yok — arama motoru her dili ayri adres
//  olarak gorur, geri tusu beklendigi gibi calisir.
//
//  Sunucu bileseni: mevcut path middleware'in yazdigi
//  basliktan okunur, istemciye JS gitmez.
// ============================================================

export async function LanguageSwitcher({
  tone = "light",
}: {
  /** "dark": koyu arka plan (giris kapisi), "light": c-header. */
  tone?: "light" | "dark";
}) {
  const [{ locale, t }, path] = await Promise.all([
    getI18n(),
    getCanonicalPath(),
  ]);

  return (
    <nav
      aria-label={t.languageSwitcher.srLabel}
      className={tone === "dark" ? "lang-switch lang-switch--dark" : "lang-switch"}
    >
      <ul className="flex items-center gap-1 text-[0.6875rem] tracking-[0.12em] sm:gap-1.5">
        {SUPPORTED_LOCALES.map((l) => {
          const active = l === locale;
          return (
            <li key={l}>
              <Link
                href={localizedPath(path, l)}
                hrefLang={l}
                lang={l}
                title={LOCALE_NAMES[l]}
                aria-current={active ? "true" : undefined}
                // Dil degisince sayfa verisi tamamen degisir;
                // onbellege alinmis RSC yuku yanlis dilde kalmasin.
                prefetch={false}
                // Renk/kenarlik: globals.css .lang-switch__link — secili
                // dil tema vurgu rengiyle dolu, digerleri kenarlikli.
                className="lang-switch__link"
              >
                <span aria-hidden="true">{LOCALE_LABELS[l]}</span>
                <span className="sr-only">{LOCALE_NAMES[l]}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
