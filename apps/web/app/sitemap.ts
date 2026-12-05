import type { MetadataRoute } from "next";
import { getSitemapEntries } from "@telif-eticaret/core";
import { SITE_URL } from "@/lib/seo";
import {
  SUPPORTED_LOCALES,
  UNPREFIXED_LOCALE,
  localizedPath,
} from "@/i18n/config";

export const revalidate = 3600; // saatte bir yenilenir

// ============================================================
//  SITEMAP
//
//  Yalnizca GERCEKTEN VAR OLAN, taranabilir (public) adresler.
//  Hesap, sepet, odeme ve kimlik sayfalari robots.ts'te
//  disallow edildikleri icin buraya da girmez.
//
//  Dinamik kayitlar (urun/kategori/koleksiyon) getSitemapEntries
//  ile gelir; yalnizca yayinda olanlar (deletedAt: null,
//  isActive: true) doner — arsivlenmis bir urunun sitemap'te
//  kalmasi Google'in 404 taramasina yol acardi.
//
//  COK DIL: her sayfa her dil icin AYRI bir <url> olarak
//  yazilir ve hepsi ayni hreflang kumesini tasir (Google'in
//  onerdigi bicim: her dil surumu digerlerini listeler).
//  x-default = oneksiz Turkce adres.
// ============================================================

type Entry = {
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  priority: number;
  lastModified?: Date;
};

function expand(entry: Entry): MetadataRoute.Sitemap {
  const languages: Record<string, string> = {};
  for (const l of SUPPORTED_LOCALES) {
    languages[l] = SITE_URL + localizedPath(entry.path, l);
  }
  languages["x-default"] = SITE_URL + localizedPath(entry.path, UNPREFIXED_LOCALE);

  return SUPPORTED_LOCALES.map((locale) => ({
    url: SITE_URL + localizedPath(entry.path, locale),
    ...(entry.lastModified ? { lastModified: entry.lastModified } : {}),
    changeFrequency: entry.changeFrequency,
    // Oneksiz Turkce ana surum; ceviriler bir tik geride.
    priority: locale === UNPREFIXED_LOCALE ? entry.priority : Math.max(0.1, entry.priority - 0.1),
    alternates: { languages },
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: Entry[] = [
    { path: "/", changeFrequency: "daily", priority: 1 },
    { path: "/atolye", changeFrequency: "weekly", priority: 0.7 },
    { path: "/hakkimizda", changeFrequency: "monthly", priority: 0.4 },
    { path: "/iletisim", changeFrequency: "monthly", priority: 0.4 },
    { path: "/siparis-takip", changeFrequency: "monthly", priority: 0.3 },
    { path: "/kargo-teslimat", changeFrequency: "monthly", priority: 0.3 },
    { path: "/iade-degisim", changeFrequency: "monthly", priority: 0.3 },
    { path: "/satici-bilgileri", changeFrequency: "yearly", priority: 0.2 },
    { path: "/mesafeli-satis-sozlesmesi", changeFrequency: "yearly", priority: 0.2 },
    { path: "/kvkk", changeFrequency: "yearly", priority: 0.2 },
    { path: "/gizlilik", changeFrequency: "yearly", priority: 0.2 },
    { path: "/cerez-politikasi", changeFrequency: "yearly", priority: 0.2 },
  ];

  const { products, categories, collections } = await getSitemapEntries();

  const entries: Entry[] = [
    ...staticPages,
    ...collections.map((c) => ({
      path: `/koleksiyon/${c.slug}`,
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...categories.map((c) => ({
      path: `/koleksiyon/${c.pageSlug}/${c.slug}`,
      lastModified: c.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.6,
    })),
    ...products.map((p) => ({
      path: `/urun/${p.slug}`,
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];

  return entries.flatMap(expand);
}
