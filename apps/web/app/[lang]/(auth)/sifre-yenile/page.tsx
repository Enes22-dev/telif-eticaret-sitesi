import type { Metadata } from "next";
import { ResetForm, MissingToken } from "./form";
import { getI18n } from "@/i18n/server";

// ============================================================
//  SIFRE YENILEME SAYFASI
//
//  Token adres satirindan okunur ve forma gecirilir.
//  Gecerlilik kontrolu SUNUCUDA (resetPasswordAction);
//  buradaki kontrol yalnizca dogru ekrani gostermek icin.
// ============================================================

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.authUi.resetPasswordTitle,
    robots: { index: false, follow: false },
  };
}

export default async function SifreYenilePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token || token.length < 16) return <MissingToken />;

  return <ResetForm token={token} />;
}