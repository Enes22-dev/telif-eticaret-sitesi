import type { Metadata } from "next";
import Link from "next/link";
import { listCategories } from "./actions";
import { listCollections } from "@/app/koleksiyonlar/collection-actions";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { CategoryForm } from "./category-form";
import { CategoryTable, type CategoryRow } from "./category-table";

// ============================================================
//  KATEGORILER — Sayfa → Kategori → Urun
//
//  Kategori bir SAYFAYA (TELIF_ETICARET / demo-sade / demo-klasik / demo-modern /
//  ATÖLYE) baglidir. Ayni isimde kategori farkli sayfalarda
//  bulunabilir ve bunlar birbirinden BAGIMSIZDIR:
//  "TELIF_ETICARET / Nargile" ile "demo-sade / Nargile" ayni kategori degildir.
//
//  Liste SAYFAYA GORE GRUPLANIR. Duz bir tablo, ayni adli iki
//  kategoriyi yan yana gosterip hangisinin hangi markaya ait
//  oldugunu belirsiz birakirdi.
//
//  Guvenlik: guardAdminPage + list* icindeki requireAdmin.
//  Sayfa korumasi TEK BASINA yeterli sayilmaz (MADDE 1.2).
// ============================================================

export const metadata: Metadata = { title: "Kategoriler" };

export default async function CategoriesPage() {
  await guardAdminPage();

  const [categories, collections] = await Promise.all([
    listCategories(),
    listCollections(),
  ]);

  const pages = collections.map((c) => ({ id: c.id, name: c.name }));
  const nameById = new Map(categories.map((c) => [c.id, c.name]));

  /** Ham kaydi tablo satirina cevirir. */
  function toRow(
    c: (typeof categories)[number],
    depth: 0 | 1,
    parentName: string | null,
  ): CategoryRow {
    return {
      id: c.id,
      name: c.name,
      nameRu: c.nameRu,
      nameEn: c.nameEn,
      nameAr: c.nameAr,
      slug: c.slug,
      description: c.description,
      descriptionRu: c.descriptionRu,
      descriptionEn: c.descriptionEn,
      descriptionAr: c.descriptionAr,
      imageUrl: c.imageUrl,
      collectionId: c.collectionId,
      parentId: c.parentId,
      sortOrder: c.sortOrder,
      isActive: c.isActive,
      pageName: c.collection?.name ?? null,
      parentName,
      productCount: c._count.products,
      depth,
    };
  }

  /*
    Bir sayfanin kategorilerini AGAC SIRASINA dizer:
    her ana kategorinin hemen ardindan alt kategorileri gelir.
  */
  function buildRows(group: typeof categories): CategoryRow[] {
    const rows: CategoryRow[] = [];
    const roots = group.filter((c) => c.parentId === null);

    for (const root of roots) {
      rows.push(toRow(root, 0, null));
      for (const child of group.filter((c) => c.parentId === root.id)) {
        rows.push(toRow(child, 1, root.name));
      }
    }

    // Ustu bu grupta olmayan kayitlar da gorunmeli; aksi halde
    // yonetici onlari duzeltemez.
    const placed = new Set(rows.map((r) => r.id));
    for (const orphan of group.filter((c) => !placed.has(c.id))) {
      rows.push(
        toRow(
          orphan,
          0,
          orphan.parentId ? (nameById.get(orphan.parentId) ?? "—") : null,
        ),
      );
    }

    return rows;
  }

  // Sayfa sirasi: koleksiyon listesinin sirasi korunur.
  const groups = collections.map((col) => ({
    id: col.id,
    name: col.name,
    slug: col.slug,
    rows: buildRows(categories.filter((c) => c.collectionId === col.id)),
  }));

  const unassigned = buildRows(categories.filter((c) => c.collectionId === null));

  const options = categories.map((c) => ({
    id: c.id,
    name: c.name,
    parentId: c.parentId,
  }));

  return (
    <AdminShell>
      <div className="stack">
        <div className="page-head">
          <div>
            <h1 className="page-title">Kategoriler</h1>
            <p className="page-sub">
              {categories.length} kategori · her kategori bir sayfanın altında
              yaşar
            </p>
          </div>
        </div>

        {/* ==================================================
            SAYFASI ATANMAMIS KATEGORILER

            En ustte ve uyari tonunda: bu kayitlar musteri
            tarafinda HIC gorunmuyor. Listenin dibinde sessizce
            dursalardi, "kategoriyi ekledim ama sitede yok"
            sorusu gunlerce cevapsiz kalirdi.
            ================================================== */}
        {unassigned.length > 0 && (
          <div className="panel">
            <div className="panel-head">
              <h2 className="panel-title">Sayfa atanmamış</h2>
              <span className="badge badge--warn">
                <span className="dot" aria-hidden="true" />
                {unassigned.length} kategori
              </span>
            </div>

            <p className="notice notice--warn" style={{ margin: "0.875rem 1rem" }}>
              Bu kategoriler hiçbir sayfaya bağlı değil ve{" "}
              <strong>müşteri tarafında görünmüyor</strong>. Düzenle&apos;ye
              basıp bir sayfa seçin.
            </p>

            <CategoryTable rows={unassigned} options={options} pages={pages} />
          </div>
        )}

        {/* ==================================================
            SAYFA SAYFA KATEGORILER
            ================================================== */}
        {groups.map((group) => (
          <div className="panel" key={group.id}>
            <div className="panel-head">
              <h2 className="panel-title">{group.name}</h2>
              <span className="hint">
                {group.rows.length} kategori ·{" "}
                <Link href={`/koleksiyonlar`} className="link">
                  sayfayı yönet
                </Link>
              </span>
            </div>

            {group.rows.length === 0 ? (
              <p className="empty">
                Bu sayfanın henüz kategorisi yok. Aşağıdaki formdan ekleyin.
              </p>
            ) : (
              <CategoryTable
                rows={group.rows}
                options={options}
                pages={pages}
              />
            )}
          </div>
        ))}

        {pages.length === 0 ? (
          <p className="notice notice--warn">
            Kategori eklemek için önce en az bir sayfa oluşturmalısınız.{" "}
            <Link href="/koleksiyonlar" className="link">
              Sayfalarımız
            </Link>
          </p>
        ) : (
          <CategoryForm mode="create" categories={options} pages={pages} />
        )}
      </div>
    </AdminShell>
  );
}
