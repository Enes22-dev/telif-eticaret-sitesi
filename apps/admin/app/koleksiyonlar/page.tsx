/* eslint-disable react/no-unescaped-entities */
import type { Metadata } from "next";
import { listHomeCardsAdmin } from "./actions";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { HomeCardRow } from "./home-card-row";
import { PageForm } from "./page-form";

// ============================================================
//  ANA SAYFA KARTLARI — YONETIM (E1)
//
//  GUvenlik: guardAdminPage + listHomeCardsAdmin(requireAdmin).
//  Ac/kapa ve duzenleme HomeCardRow icindeki action'larla
//  (toggleHomeCardAction / updateHomeCardAction).
// ============================================================

export const metadata: Metadata = { title: "Ana sayfa kartları" };

export default async function HomeCardsPage() {
  await guardAdminPage();
  const cards = await listHomeCardsAdmin();

  const mapped = cards.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    description: c.description,
    descriptionRu: c.descriptionRu,
    descriptionEn: c.descriptionEn,
    descriptionAr: c.descriptionAr,
    /*
      KART GORSELI cardImageUrl alanindadir, imageUrl degil.

      Once imageUrl gonderiliyordu ve o alan hep bostu: kart
      onizlemesi hic gorunmuyor, duzenleme formundaki adres
      kutusu BOS aciliyordu. Kutu bos acildigi icin kaydetmek
      mevcut gorseli SILIYORDU.
    */
    imageUrl: c.cardImageUrl,
    customHref: c.customHref,
    isActive: c.isActive,
    showOnHome: c.showOnHome,
    homeOrder: c.homeOrder,
    productCount: c._count.products,
  }));

  return (
    <AdminShell>
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <div>
          <h1 className="text-lg" style={{ color: "var(--color-text)" }}>
            Ana sayfa kartları
          </h1>
          <p className="hint">
            Kartları açıp kapatabilirsiniz. Kapalı kart ana sayfada "Yakında" görünür ve
            tıklanamaz — bakıma almak için idealdir.
          </p>
        </div>
    <PageForm />
        {mapped.length === 0 ? (
          <p className="empty">Koleksiyon bulunamadı.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {mapped.map((c) => (
              <HomeCardRow key={c.id} card={c} />
            ))}
          </div>
        )}
      </div>
    </AdminShell>
  );
}
