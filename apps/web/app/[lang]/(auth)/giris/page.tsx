import type { Metadata } from "next";
import GirisForm from "./form";
import { isSafeRelativePath } from "@telif-eticaret/core";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.header.login,
    // Kimlik sayfalari arama sonuclarinda gorunmemeli.
    robots: { index: false, follow: false },
  };
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ donus?: string }>;
}) {
  const { donus } = await searchParams;

  // Asil dogrulama SUNUCUDA (loginAction). Burada da elenir:
  // guvensiz deger ("//x", "/\x") forma hic girmesin — katmanli savunma.
  // Dizi gelirse (?donus=a&donus=b) reddedilir.
  const safe = typeof donus === "string" && isSafeRelativePath(donus) ? donus : undefined;
  return <GirisForm returnTo={safe} />;
}