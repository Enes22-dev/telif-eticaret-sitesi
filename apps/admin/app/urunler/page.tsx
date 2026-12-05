import type { Metadata } from "next";
import Link from "next/link";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { listCategories } from "../kategoriler/actions";
import { listCatalogProducts } from "./simple-actions";
import { CategoryTree, type TreeNode } from "./category-tree";
import { ProductTable } from "./product-table";

// ============================================================
//  URUNLER — dokuman 4 / 5 / 6
//
//  Sol: kategori agaci (filtre)
//  Sag: urun tablosu (sirala · duzenle · kopyala · sil)
//
//  Kategori secimi URL'de durur (?kategori=...). Boylece
//  sayfa yenilendiginde secim kaybolmaz ve baglanti
//  paylasilabilir.
//
//  Guvenlik: guardAdminPage + list* fonksiyonlarindaki
//  requireAdmin. Sayfa korumasi TEK BASINA yeterli sayilmaz
//  (MADDE 1.2) — her action kendi kontrolunu yapar.
//  Arama ve sayfa parametreleri sunucuda sinirlanir; client
//  "sayfa=999999" gonderip agir sorgu tetikleyemez.
// ============================================================

export const metadata: Metadata = { title: "Ürünler" };

type SearchParams = Promise<{
  kategori?: string;
  q?: string;
  arsiv?: string;
  sayfa?: string;
}>;

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await guardAdminPage();
  const sp = await searchParams;

  const categoryId = sp.kategori?.toString().slice(0, 40) || undefined;
  const query = sp.q?.toString().slice(0, 100) ?? "";
  const includeArchived = sp.arsiv === "1";
  const page = Math.max(1, Number(sp.sayfa) || 1);

  const [categories, result] = await Promise.all([
    listCategories(),
    listCatalogProducts({ categoryId, query, includeArchived, page }),
  ]);

  // ----------------------------------------------------------
  //  AGAC KURULUMU
  //
  //  Alt kategorinin urun sayisi ana kategoriye EKLENEREK
  //  gosterilir. Yonetici "Nargile" satirinda 0 gorup altinda
  //  40 urun oldugunu fark edememezdi.
  // ----------------------------------------------------------
  const roots = categories.filter((c) => c.parentId === null);

  const nodes: TreeNode[] = roots.map((root) => {
    const children = categories
      .filter((c) => c.parentId === root.id)
      .map((child) => ({
        id: child.id,
        name: child.name,
        productCount: child._count.products,
        isActive: child.isActive,
        children: [],
      }));

    return {
      id: root.id,
      name: root.name,
      productCount:
        root._count.products +
        children.reduce((sum, c) => sum + c.productCount, 0),
      isActive: root.isActive,
      children,
    };
  });

  // Agacta yeri belirsiz kategoriler kaybolmasin.
  const placed = new Set(
    nodes.flatMap((n) => [n.id, ...n.children.map((c) => c.id)]),
  );
  for (const orphan of categories.filter((c) => !placed.has(c.id))) {
    nodes.push({
      id: orphan.id,
      name: orphan.name,
      productCount: orphan._count.products,
      isActive: orphan.isActive,
      children: [],
    });
  }

  const totalProducts = categories.reduce(
    (sum, c) => sum + c._count.products,
    0,
  );

  const selectedCategory = categoryId
    ? (categories.find((c) => c.id === categoryId) ?? null)
    : null;

  /** Sayfalama baglantisi — mevcut filtreler korunur. */
  function pageHref(next: number): string {
    const params = new URLSearchParams();
    if (categoryId) params.set("kategori", categoryId);
    if (query) params.set("q", query);
    if (includeArchived) params.set("arsiv", "1");
    if (next > 1) params.set("sayfa", String(next));
    const qs = params.toString();
    return qs ? `/urunler?${qs}` : "/urunler";
  }

  return (
    <AdminShell>
      <div className="stack">
        {/* ================= BASLIK + EYLEMLER ================= */}
        <div className="page-head">
          <div>
            <h1 className="page-title">Ürünler</h1>
            <p className="page-sub">
              {selectedCategory ? `${selectedCategory.name} · ` : ""}
              {result.total} ürün
              {includeArchived ? " (silinmişler dahil)" : ""}
            </p>
          </div>

          <div className="actions">
            <Link href="/medya" className="btn btn--ghost btn--sm">
              Medya
            </Link>
            <Link href="/urunler/csv" className="btn btn--ghost btn--sm">
              Toplu yükle (CSV)
            </Link>
            <Link
              href={
                categoryId ? `/urunler/yeni?kategori=${categoryId}` : "/urunler/yeni"
              }
              className="btn btn--gold btn--sm"
            >
              Yeni ürün
            </Link>
          </div>
        </div>

        <div className="split">
          {/* ================= SOL: KATEGORI AGACI ================= */}
          <CategoryTree
            nodes={nodes}
            selectedId={categoryId ?? null}
            totalCount={totalProducts}
            query={query}
            includeArchived={includeArchived}
          />

          {/* ================= SAG: URUN TABLOSU ================= */}
          <div className="panel">
            <div className="panel-head">
              <h2 className="panel-title">
                {selectedCategory ? selectedCategory.name : "Tüm ürünler"}
              </h2>

              {result.sortable && (
                <span className="hint">Sürükleyerek sıralayabilirsiniz</span>
              )}
            </div>

            {/* ---------------- ARAMA ---------------- */}
            <form className="toolbar" method="get">
              {/* Kategori secimi arama yapilinca da korunmali. */}
              {categoryId && (
                <input type="hidden" name="kategori" value={categoryId} />
              )}

              <div className="field" style={{ flex: "1 1 15rem", minWidth: 0 }}>
                <label className="label" htmlFor="urun-ara">
                  Ara
                </label>
                <input
                  id="urun-ara"
                  name="q"
                  className="input"
                  defaultValue={query}
                  maxLength={100}
                  placeholder="Ürün adı, adres veya kod"
                />
              </div>

              <label className="check" style={{ paddingBottom: "0.5rem" }}>
                <input
                  type="checkbox"
                  name="arsiv"
                  value="1"
                  className="checkbox"
                  defaultChecked={includeArchived}
                />
                Silinmişler dahil
              </label>

              <button type="submit" className="btn btn--ghost btn--sm">
                Filtrele
              </button>

              {(query || includeArchived) && (
                <Link
                  href={categoryId ? `/urunler?kategori=${categoryId}` : "/urunler"}
                  className="link"
                >
                  Temizle
                </Link>
              )}
            </form>

            {result.truncated && (
              <p className="notice notice--warn" style={{ margin: "0.75rem 1rem" }}>
                Bu kategoride 500&apos;den fazla ürün var. Sıralama ilk 500 ürün
                için geçerlidir.
              </p>
            )}

            {query && result.sortable && (
              <p className="hint" style={{ padding: "0.5rem 1rem 0" }}>
                Arama açıkken sıralama listenin tamamına uygulanır.
              </p>
            )}

            <ProductTable
              products={result.products}
              categoryId={result.sortable ? (categoryId ?? null) : null}
              sortable={result.sortable}
            />

            {/* ---------------- SAYFALAMA ---------------- */}
            {result.pageCount > 1 && (
              <div className="pager">
                <span>
                  Sayfa {result.page} / {result.pageCount}
                </span>

                <div className="actions">
                  {result.page > 1 ? (
                    <Link
                      href={pageHref(result.page - 1)}
                      className="btn btn--ghost btn--sm"
                    >
                      Önceki
                    </Link>
                  ) : (
                    <button className="btn btn--ghost btn--sm" disabled>
                      Önceki
                    </button>
                  )}

                  {result.page < result.pageCount ? (
                    <Link
                      href={pageHref(result.page + 1)}
                      className="btn btn--ghost btn--sm"
                    >
                      Sonraki
                    </Link>
                  ) : (
                    <button className="btn btn--ghost btn--sm" disabled>
                      Sonraki
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
