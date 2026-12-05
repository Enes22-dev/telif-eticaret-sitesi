import type { Metadata } from "next";
import KayitForm from "./form";
import { getI18n } from "@/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: t.header.register,
    robots: { index: false, follow: false },
  };
}

export default function Page() {
  return <KayitForm />;
}