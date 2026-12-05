"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { listBrandProducts, type BrandProductRow } from "./actions";
import { deleteProductAction } from "@/app/urunler/simple-actions";
import { ConfirmAction } from "@/components/confirm-action";

// ============================================================
//  MARKA ALTINDAKI URUNLER
//
//  Marka duzenleme panelinin hemen altinda acilir. Silme
//  urunler sayfasindakiyle AYNI action'i (deleteProductAction)
//  kullanir — urun ekleme/duzenleme akisina hic dokunulmadi,
//  yalnizca markadan da erisilebilir bir silme kisayolu eklendi.
// ============================================================

export function BrandProducts({ brandId }: { brandId: string }) {
  const [products, setProducts] = useState<BrandProductRow[] | null>(null);
  const router = useRouter();

  const load = useCallback(() => {
    listBrandProducts(brandId).then(setProducts);
  }, [brandId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="panel" style={{ marginTop: "0.75rem" }}>
      <div className="panel-head">
        <h3 className="panel-title" style={{ fontSize: "0.875rem" }}>
          Marka altındaki ürünler
        </h3>
        {products && <span className="hint">{products.length} ürün</span>}
      </div>

      <div className="panel-body">
        {products === null ? (
          <p className="hint">Yükleniyor…</p>
        ) : products.length === 0 ? (
          <p className="empty">Bu markaya bağlı ürün yok.</p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Ürün</th>
                  <th className="num">Fiyat</th>
                  <th>Durum</th>
                  <th aria-label="İşlemler" />
                </tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td className="num mono">{p.basePrice} TL</td>
                    <td>
                      <span
                        className={`badge ${p.isActive ? "badge--ok" : "badge--muted"}`}
                      >
                        <span className="dot" aria-hidden="true" />
                        {p.isActive ? "Aktif" : "Pasif"}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <Link
                          href={`/urunler/${p.id}`}
                          className="btn btn--ghost btn--sm"
                        >
                          Düzenle
                        </Link>

                        <ConfirmAction
                          action={deleteProductAction}
                          fields={{ id: p.id }}
                          title="Ürünü sil"
                          message={`"${p.name}" ürününü silmek istediğinize emin misiniz?`}
                          warning="Ürün mağazadan kaldırılır ve açık sepetlerden çıkarılır. Geçmiş siparişler etkilenmez."
                          triggerLabel="Sil"
                          onDone={() => {
                            load();
                            router.refresh();
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
