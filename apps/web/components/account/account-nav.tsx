"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logoutAction } from "@/app/[lang]/(auth)/actions";
import { useI18n } from "@/i18n/client";

// ============================================================
//  HESABIM YAN MENUSU
//
//  Aktif sayfa hem renkle hem sol kenar cizgisiyle
//  isaretlenir — renk korlugu olan kullanici da ayirt
//  edebilmeli.
// ============================================================

const LINKS = [
  { href: "/hesabim", key: "overview", exact: true },
  { href: "/hesabim/siparislerim", key: "orders" },
  { href: "/hesabim/adreslerim", key: "addresses" },
  { href: "/hesabim/favorilerim", key: "favorites" },
  { href: "/hesabim/guvenlik", key: "security" },
  { href: "/hesabim/bildirim-tercihleri", key: "notifications" },
  { href: "/hesabim/gizlilik", key: "privacy" },
] as const;

export function AccountNav() {
  const pathname = usePathname();
  const { t, href } = useI18n();

  return (
    <nav aria-label={t.account.menu} className="flex flex-col gap-1">
      {LINKS.map((link) => {
        // usePathname dil onekini icerir (/en/hesabim); karsilastirma
        // da onekli adresle yapilir.
        const target = href(link.href);
        const active = "exact" in link
          ? pathname === target
          : pathname.startsWith(target);

        return (
          <Link
            key={link.href}
            href={target}
            className="a-nav__link"
            aria-current={active ? "page" : undefined}
          >
            {t.account.nav[link.key]}
          </Link>
        );
      })}

      <div
        className="my-2 h-px w-full"
        style={{ background: "var(--c-line)" }}
        aria-hidden="true"
      />

      {/* Yardim: ayri bir hesap sayfasi degil, sitedeki
          iletisim sayfasina gidiyor. Ayni icerigi iki
          yerde tutmuyoruz. */}
      <Link href={href("/iletisim")} className="a-nav__link">
        {t.account.helpContact}
      </Link>

      <div
        className="my-2 h-px w-full"
        style={{ background: "var(--c-line)" }}
        aria-hidden="true"
      />

      {/*
        Cikis bir FORM ile yapiliyor, baglantiyla degil.
        MADDE 17 — Durum degistiren islemler GET ile
        tetiklenmemeli; onceden getirme (prefetch) veya
        tarayici eklentisi kullaniciyi habersiz cikarabilir.
      */}
      <form action={logoutAction}>
        <button type="submit" className="a-nav__link w-full text-start">
          {t.account.logout}
        </button>
      </form>
    </nav>
  );
}