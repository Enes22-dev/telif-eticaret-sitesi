import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getProductDetail } from "../actions";
import { getSimpleProduct } from "../simple-actions";
import { listCategories } from "@/app/kategoriler/actions";
import { listBrands } from "@/app/markalar/actions";
import { listCollections } from "@/app/koleksiyonlar/collection-actions";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { ProductForm } from "../product-form";
import { VariantForm, VariantRow } from "../variant-form";
import { ProductImages } from "../product-images";
import { CollectionAssignPanel } from "./_components/collection-assign-panel";

// ============================================================
//  URUN DUZENLEME
//
//  Ust kisim BASIT form: gunluk is (ad, fiyat, stok, gorsel,
//  kategori) burada biter.
//
//  Alt kisimdaki paneller ISTEGE BAGLI ve katlanmis gelir:
//    Varyantlar  — renk/beden satan urunler icin
//    Ek görseller — birden fazla acidan foto
//    Koleksiyonlar — urun hangi sayfalarda gorunecek
//
//  <details> ile katlanmis olmalari onemli: yonetici her urun
//  duzenlemesinde bu ucuyle karsilasirsa ekran yine karisik
//  gorunur. Gerekmedikce ACILMAZLAR.
//
//  Guvenlik: guardAdminPage + her okuma fonksiyonunda
//  requireAdmin. Gecersiz id null doner → 404.
// ============================================================

export const metadata: Metadata = { title: "Ürün düzenle" };

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await guardAdminPage();
  const { id } = await params;

  const [simple, detail, categories, brands, collections] = await Promise.all([
    getSimpleProduct(id),
    getProductDetail(id),
    listCategories(),
    listBrands(),
    listCollections(),
  ]);

  if (!simple || !detail) notFound();

  return (
    <AdminShell>
      <div className="stack" style={{ maxWidth: "52rem" }}>
        {/* ================= BASLIK ================= */}
        <div className="page-head">
          <div>
            <h1 className="page-title">{simple.name}</h1>
            <p className="page-sub">
              <span className="mono">{simple.slug}</span>
              {simple.variantCount > 1 && ` · ${simple.variantCount} varyant`}
            </p>
          </div>

          <div className="actions">
            <span
              className={`badge ${
                simple.archived
                  ? "badge--muted"
                  : simple.isActive
                    ? "badge--ok"
                    : "badge--warn"
              }`}
            >
              <span className="dot" aria-hidden="true" />
              {simple.archived
                ? "Silinmiş"
                : simple.isActive
                  ? "Yayında"
                  : "Pasif"}
            </span>

            <Link href="/urunler" className="btn btn--ghost btn--sm">
              Geri
            </Link>
          </div>
        </div>

        {simple.archived && (
          <p className="notice notice--warn">
            Bu ürün silinmiş. Mağazada görünmüyor ve satın alınamıyor. Geçmiş
            siparişleri korumak için kayıt tutuluyor.
          </p>
        )}

        {/* ================= BASIT FORM ================= */}
        <ProductForm
          mode="edit"
          categories={categories}
          brands={brands}
          pages={collections.map((c) => ({ id: c.id, name: c.name }))}
          values={{
            id: simple.id,
            name: simple.name,
            nameRu: simple.nameRu,
            nameEn: simple.nameEn,
            nameAr: simple.nameAr,
            slug: simple.slug,
            sku: simple.sku,
            shortDesc: simple.shortDesc,
            shortDescRu: simple.shortDescRu,
            shortDescEn: simple.shortDescEn,
            shortDescAr: simple.shortDescAr,
            description: simple.description,
            descriptionRu: simple.descriptionRu,
            descriptionEn: simple.descriptionEn,
            descriptionAr: simple.descriptionAr,
            categoryId: simple.categoryId,
            brandId: simple.brandId,
            price: simple.price,
            stock: simple.stock,
            imageUrl: simple.imageUrl,
            atelierPart: simple.atelierPart,
            isActive: simple.isActive,
            isFeatured: simple.isFeatured,
            isDiscount: simple.isDiscount,
            isPopular: simple.isPopular,
            isNew: simple.isNew,
            collectionId: simple.collectionId,
            simpleEditable: simple.simpleEditable,
            variantCount: simple.variantCount,
          }}
        />

        {/* ================= GELISMIS: VARYANTLAR ================= */}
        <details className="panel">
          <summary className="panel-head" style={{ cursor: "pointer" }}>
            <span className="panel-title">
              Varyantlar ({detail.variants.length})
            </span>
            <span className="hint">Renk / beden satıyorsanız</span>
          </summary>

          <div className="panel-body">
            <p className="hint" style={{ marginTop: 0 }}>
              Birden fazla varyant eklerseniz fiyat ve stok buradan yönetilir;
              yukarıdaki basit alanlar kilitlenir.
            </p>

            {detail.variants.length === 0 ? (
              <p className="empty">Henüz varyant yok.</p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>SKU</th>
                      <th>Ad / Özellik</th>
                      <th className="num">Fiyat</th>
                      <th className="num">Stok</th>
                      <th />
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {detail.variants.map((v) => (
                      <VariantRow
                        key={v.id}
                        variant={{
                          id: v.id,
                          sku: v.sku,
                          name: v.name,
                          nameEn: v.nameEn,
                          nameRu: v.nameRu,
                          nameAr: v.nameAr,
                          colorName: v.colorName,
                          sizeName: v.sizeName,
                          price: v.price,
                          stock: v.stock,
                          isActive: v.isActive,
                        }}
                      />
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-4">
              <VariantForm productId={detail.id} />
            </div>
          </div>
        </details>

        {/* ================= GELISMIS: EK GORSELLER ================= */}
        <details className="panel">
          <summary className="panel-head" style={{ cursor: "pointer" }}>
            <span className="panel-title">
              Ek görseller ({detail.images.length})
            </span>
            <span className="hint">Ürün sayfasındaki galeri</span>
          </summary>

          <div className="panel-body">
            <p className="hint" style={{ marginTop: 0 }}>
              İlk görsel ürün kartında görünür ve yukarıdaki{" "}
              <strong>Ürün görseli</strong> alanından yönetilir. Buradan galeri
              için ek görsel ekleyebilirsiniz.
            </p>

            {/*
              Dosya yukleme YOK — dokuman 12. Gorseller sisteme
              yalnizca Medya sayfasindan girer; burada adresleri
              baglanir. Ayni gorsel birden fazla urunde
              kullanilabilsin diye.
            */}
            <ProductImages productId={detail.id} images={detail.images} />
          </div>
        </details>

        {/* ================= GELISMIS: KOLEKSIYONLAR ================= */}
        <details className="panel">
          <summary className="panel-head" style={{ cursor: "pointer" }}>
            <span className="panel-title">
              Koleksiyonlar ({detail.collections.length})
            </span>
            <span className="hint">Ürün hangi sayfalarda görünsün</span>
          </summary>

          <div className="panel-body">
            <CollectionAssignPanel
              productId={detail.id}
              product={detail}
              collections={collections}
            />
          </div>
        </details>
      </div>
    </AdminShell>
  );
}
