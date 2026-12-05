import type { Metadata } from "next";
import { SifremiUnuttumForm } from "./form";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.authUi.forgotPassword,
    // Kimlik sayfalari arama sonuclarinda gorunmemeli.
    robots: { index: false, follow: false },
  };
}

export default function SifremiUnuttumPage() {
  return <SifremiUnuttumForm />;
}
