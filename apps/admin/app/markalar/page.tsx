import type { Metadata } from "next";
import { listBrands } from "./actions";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { BrandForm } from "./brand-form";
import { BrandTable } from "./brand-table";

// ============================================================
//  MARKALAR — Vitrin
//
//  Enes talebi: markalar "Sayfalarımız" (koleksiyonlar) altina
//  gomulu bir bolum DEGIL, Vitrin grubunda kendi basina bir
//  sayfa. Marka, urunun KIM tarafindan uretildigini soyler
//  ((Telif)-ETicaret-Sitesi / demo-sade / demo-klasik / demo-modern); "Sayfalarımız" ise ana
//  sayfa kartlarini yonetir — ikisi farkli kavramlar.
//
//  Guvenlik: guardAdminPage + listBrands icindeki requireAdmin.
// ============================================================

export const metadata: Metadata = { title: "Markalar" };

export default async function MarkalarPage() {
  await guardAdminPage();
  const brands = await listBrands();

  return (
    <AdminShell>
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <div>
          <h1 className="text-lg" style={{ color: "var(--color-text)" }}>
            Markalar
          </h1>
          <p className="hint">
            Ürünlerin hangi marka altında satıldığını buradan yönetin.
          </p>
        </div>

        <div className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Marka listesi</h2>
            <span className="hint">{brands.length} marka</span>
          </div>

          <div className="panel-body">
            <BrandTable
              brands={brands.map((b) => ({
                id: b.id,
                name: b.name,
                slug: b.slug,
                logoUrl: b.logoUrl ?? "",
                isActive: b.isActive,
                productCount: b._count.products,
              }))}
            />
          </div>
        </div>

        <BrandForm />
      </div>
    </AdminShell>
  );
}
