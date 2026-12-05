"use client";

import { createContext, useContext, type ReactNode } from "react";
import {
  DEFAULT_LOCALE,
  INTL_LOCALE,
  localizeHref,
  type Locale,
} from "./config";
import tr, { type Dictionary } from "./dictionaries/tr";
import en from "./dictionaries/en";
import ru from "./dictionaries/ru";
import ar from "./dictionaries/ar";

// ============================================================
//  MUSTERI DILI — ISTEMCI TARAFI
//
//  Sozlukte FONKSIYONLAR var (cartAria(count) gibi); bunlar
//  sunucudan istemci bilesenine prop olarak GECIRILEMEZ
//  (serilestirilemez). Bu yuzden istemci sozlukleri kendisi
//  import eder; sunucudan yalnizca dil KODU gelir.
//
//  Sozlukler yalnizca arayuz metni tasir (birkac KB). Uzun
//  yasal metinler burada DEGIL, sunucu sayfalarinda durur —
//  istemci paketine girmesinler.
// ============================================================

const DICTIONARIES: Record<Locale, Dictionary> = { tr, en, ru, ar };

const LocaleContext = createContext<Locale>(DEFAULT_LOCALE);

export function I18nProvider({
  locale,
  children,
}: {
  locale: Locale;
  children: ReactNode;
}) {
  return <LocaleContext value={locale}>{children}</LocaleContext>;
}

export function useI18n() {
  const locale = useContext(LocaleContext);
  return {
    locale,
    t: DICTIONARIES[locale],
    href: (path: string) => localizeHref(path, locale),
    intl: INTL_LOCALE[locale],
  };
}
