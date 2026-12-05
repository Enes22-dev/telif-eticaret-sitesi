import { notFound } from "next/navigation";
import { isLocale } from "@/i18n/config";

// ============================================================
//  DIL SEGMENTI
//
//  Middleware gecersiz bir oneki buraya hic ulastirmaz (Turkce
//  adresler /tr/... olarak YENIDEN YAZILIR). Bu kontrol yine de
//  kalir: /tr disindaki bir yol icerde dogrudan cagrilirsa
//  (orn. middleware matcher'i degisirse) sessizce Turkce
//  sayfa uretmek yerine 404 doner.
//
//  <html lang/dir> kok layout'ta ayarlanir — bu segment kok
//  layout'un ALTINDA, html etiketine erisimi yok.
// ============================================================

export default async function LangLayout({
  children,
  params,
}: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();

  return children;
}
