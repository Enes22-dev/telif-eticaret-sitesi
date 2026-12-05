import type { Metadata } from "next";
import Link from "next/link";
import { listCategories } from "@/app/kategoriler/actions";
import { listBrands } from "@/app/markalar/actions";
import { listCollections } from "@/app/koleksiyonlar/collection-actions";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { ProductForm } from "../product-form";

// ============================================================
//  YENI URUN — dokuman 7
//
//  Form sade tutuldu: ad, kod, kategori, marka, fiyat, stok,
//  gorsel, aciklama. Varyant ve koleksiyon atamasi urun
//  olustuktan SONRA, duzenleme ekraninda yapilir — yeni bir
//  urun eklerken bu kavramlarla ugrasmak gereksiz.
//
//  Guvenlik: guardAdminPage her yuklemede oturum ve rol
//  dogrular; form gonderimi createSimpleProductAction icindeki
//  requireAdmin + zod dogrulamasindan gecer.
// ============================================================

export const metadata: Metadata = { title: "Yeni ürün" };

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string }>;
}) {
  await guardAdminPage();
  const sp = await searchParams;

  const [categories, brands, collections] = await Promise.all([
    listCategories(),
    listBrands(),
    listCollections(),
  ]);

  const pages = collections.map((c) => ({ id: c.id, name: c.name }));

  // Liste ekraninda bir kategori seciliyken "Yeni ürün"e
  // basildiysa o kategori onceden secili gelir.
  const preset = sp.kategori?.toString().slice(0, 40);

  return (
    <AdminShell>
      <div className="stack" style={{ maxWidth: "48rem" }}>
        <div className="page-head">
          <div>
            <h1 className="page-title">Yeni ürün</h1>
            <p className="page-sub">
              Kaydettikten sonra varyant, ek görsel ve koleksiyon
              ekleyebilirsiniz.
            </p>
          </div>

          <Link href="/urunler" className="btn btn--ghost btn--sm">
            Geri
          </Link>
        </div>

        {categories.filter((c) => c.collectionId !== null).length === 0 ? (
          <p className="notice notice--warn">
            Ürün eklemek için önce bir <strong>sayfaya bağlı</strong> kategori
            oluşturmalısınız. Sayfası olmayan kategoriye ürün eklenebilir ama
            ürün müşteri tarafında görünmez.{" "}
            <Link href="/kategoriler" className="link">
              Kategoriler
            </Link>
          </p>
        ) : (
          <ProductForm
            mode="create"
            categories={categories}
            brands={brands}
            pages={pages}
            presetCategoryId={preset}
          />
        )}
      </div>
    </AdminShell>
  );
}
