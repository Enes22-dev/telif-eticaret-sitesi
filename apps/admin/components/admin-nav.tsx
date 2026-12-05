"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminLogoutAction } from "@/app/giris/actions";

// ============================================================
//  YONETIM PANELI GEZINMESI
//
//  "Koleksiyonlar" → "Sayfalarımız" olarak yeniden adlandirildi
//  (Enes talebi). Musteri bunlari "koleksiyon" olarak degil
//  ana sayfadaki kartlar/sayfalar olarak dusunuyor; teknik
//  terim yerine musterinin kendi diliyle konusmak karisikligi
//  onluyor.
//
//  KATALOG bolumu uc net ise indirgendi:
//    Ürünler     → ne satiyoruz
//    Kategoriler → nasil grupluyoruz
//    Medya       → gorseller nerede
//
//  Markalar: onceden "Sayfalarımız" ekraninin ICINE gomuluydu.
//  Enes talebi: kendi basina, Vitrin altinda ayri bir sayfa
//  olsun — "Sayfalarımız"in bir alt basligi degil, esit
//  seviyede bir vitrin ogesi (apps/admin/app/markalar).
// ============================================================

type NavItem = {
  href: string;
  label: string;
  exact?: boolean;
  superOnly?: boolean;
};

const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "Satış",
    items: [
      { href: "/", label: "Genel bakış", exact: true },
      { href: "/siparisler", label: "Siparişler" },
      { href: "/kuponlar", label: "Kuponlar" },
      { href: "/kargo-ucretleri", label: "Kargo Ücretleri" },
    ],
  },
  {
    title: "Katalog",
    items: [
      { href: "/urunler", label: "Ürünler" },
      { href: "/kategoriler", label: "Kategoriler" },
      { href: "/medya", label: "Medya" },
    ],
  },
  {
    title: "Vitrin",
    items: [
      { href: "/koleksiyonlar", label: "Sayfalarımız" },
      { href: "/markalar", label: "Markalar" },
      { href: "/arkaplan", label: "Arka Plan" },
      { href: "/popup", label: "Tanıtım Penceresi" },
    ],
  },
  {
    // Enes talebi: yasal metinler kendi basliginda, her belge
    // ayri satirda. Her belgenin icinde TR/EN/RU/AR sekmeleri.
    title: "Yasal Metinler",
    items: [
      { href: "/yasal-metinler", label: "Genel durum", exact: true },
      { href: "/yasal-metinler/kvkk", label: "KVKK Aydınlatma" },
      { href: "/yasal-metinler/gizlilik", label: "Gizlilik Politikası" },
      { href: "/yasal-metinler/mesafeli-satis-sozlesmesi", label: "Mesafeli Satış" },
      { href: "/yasal-metinler/cerez-politikasi", label: "Çerez Politikası" },
    ],
  },
  {
    title: "Sistem",
    items: [
      { href: "/kullanicilar", label: "Kullanıcılar" },
      { href: "/loglar", label: "Kayıtlar" },
      { href: "/guvenlik", label: "Güvenlik" },
      { href: "/ayarlar", label: "Ayarlar" },
      { href: "/sistem", label: "Sistem Araçları" },
      { href: "/kilavuz", label: "Kullanım Kılavuzu" },
    ],
  },
];

export function AdminNav({
  role,
  pendingOrders = 0,
}: {
  role: string;
  pendingOrders?: number;
}) {
  const pathname = usePathname();
  const isSuper = role === "SUPER_ADMIN";

  return (
    <nav aria-label="Yönetim menüsü" className="flex flex-1 flex-col pb-4">
      {GROUPS.map((group) => (
        <div key={group.title}>
          <p className="nav-group">{group.title}</p>

          {group.items
            .filter((item) => !item.superOnly || isSuper)
            .map((item) => {
              const active = item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);

              const showBadge =
                item.href === "/siparisler" && pendingOrders > 0;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="nav-link"
                  aria-current={active ? "page" : undefined}
                >
                  {item.label}

                  {showBadge && (
                    <span
                      className="nav-badge"
                      aria-label={`${pendingOrders} işlem bekliyor`}
                    >
                      {pendingOrders > 99 ? "99+" : pendingOrders}
                    </span>
                  )}
                </Link>
              );
            })}
        </div>
      ))}

      <div className="mt-auto px-3.5 pt-6">
        <form action={adminLogoutAction}>
          <button type="submit" className="btn btn--ghost w-full">
            Çıkış yap
          </button>
        </form>
      </div>
    </nav>
  );
}