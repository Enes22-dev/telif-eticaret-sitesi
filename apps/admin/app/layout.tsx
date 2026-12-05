import type { Metadata } from "next";
import { Jost } from "next/font/google";
import "./globals.css";

// ============================================================
//  YONETIM PANELI KOK YERLESIMI
//
//  Tek font: panelde okunabilirlik ve yogunluk onemli,
//  serif basliklara gerek yok. Jost geometrik ve net.
// ============================================================

const jost = Jost({
  subsets: ["latin", "latin-ext"],
  weight: ["300", "400", "500"],
  variable: "--font-jost",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "(Telif)-ETicaret-Sitesi Yönetim",
    template: "%s · (Telif)-ETicaret-Sitesi Yönetim",
  },
  /*
    MADDE 8 — Yonetim paneli arama motorlarinda
    GORUNMEMELI. Panelin varligi ve adresi kesfedilmesin.
  */
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false },
  },
};

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr" className={jost.variable}>
      <body>{children}</body>
    </html>
  );
}