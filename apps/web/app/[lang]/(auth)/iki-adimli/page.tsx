import type { Metadata } from "next";
import IkiAdimliForm from "./form";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.authUi.twoFactorTitle,
    robots: { index: false, follow: false },
  };
}

export default function Page() {
  return <IkiAdimliForm />;
}