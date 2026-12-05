"use client";

import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import { BrandForm } from "./brand-form";
import { BrandProducts } from "./brand-products";
import { deleteBrandAction } from "./actions";
import { ConfirmAction, type ActionResult } from "@/components/confirm-action";

// ============================================================
//  MARKA TABLOSU
//
//  Onceki halde tablo salt-okunurdu: marka olusturulduktan
//  sonra DUZENLEME veya ARSIVLEME icin hicbir yol yoktu (yalnizca
//  formun altindaki "Yeni marka" formu vardi). Bu, "markalar
//  kismi yok" izlenimine yol aciyordu — liste gorunuyordu ama
//  hicbir satirla etkilesime girilemiyordu.
//
//  Duzenleme satirin hemen ALTINDA acilir (kategoriler
//  tablosuyla ayni desen — apps/admin/app/kategoriler/category-table.tsx).
// ============================================================

export type BrandRow = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string;
  isActive: boolean;
  productCount: number;
};

/**
 * deleteBrandAction useActionState bicimindedir ({status, message}),
 * ConfirmAction ise duz {ok, message} bekler — burada uyarluyoruz.
 * Onceden "Sil" yalnizca Duzenle panelinin ICINDE vardi; "listeden
 * silinmiyor, sadece duzenle var" sikayeti buradan geliyordu. Ayrica
 * bu artik GERCEK silme — markalarda goruntulenebilecek bir "arsiv"
 * ekrani olmadigi icin soft-delete + "arsivlendi" mesaji yalniz
 * kafa karistiriyordu (Enes talebi).
 */
async function deleteBrand(formData: FormData): Promise<ActionResult> {
  const result = await deleteBrandAction({ status: "idle" }, formData);
  if (result.status === "success") return { ok: true, message: result.message };
  if (result.status === "error") return { ok: false, message: result.message };
  return { ok: false, message: "İşlem tamamlanamadı." };
}

export function BrandTable({ brands }: { brands: BrandRow[] }) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const router = useRouter();

  if (brands.length === 0) {
    return <p className="empty">Henüz marka yok.</p>;
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Marka</th>
            <th className="num">Ürün</th>
            <th>Durum</th>
            <th aria-label="İşlemler" />
          </tr>
        </thead>
        <tbody>
          {brands.map((b) => (
            <Fragment key={b.id}>
              <tr>
                <td>
                  <div>{b.name}</div>
                  <div
                    className="mono text-[0.6875rem]"
                    style={{ color: "var(--color-faint)" }}
                  >
                    {b.slug}
                  </div>
                </td>
                <td className="num mono">{b.productCount}</td>
                <td>
                  <span
                    className={`badge ${b.isActive ? "badge--ok" : "badge--muted"}`}
                  >
                    <span className="dot" aria-hidden="true" />
                    {b.isActive ? "Aktif" : "Pasif"}
                  </span>
                </td>
                <td>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() =>
                        setEditingId(editingId === b.id ? null : b.id)
                      }
                    >
                      {editingId === b.id ? "Kapat" : "Düzenle"}
                    </button>

                    <ConfirmAction
                      action={deleteBrand}
                      fields={{ id: b.id }}
                      title="Markayı sil"
                      message={`"${b.name}" markasını silmek istediğinize emin misiniz?`}
                      warning={
                        b.productCount > 0
                          ? `Bu markaya bağlı ${b.productCount} ürün var. Önce ürünleri başka bir markaya taşıyın veya silin.`
                          : undefined
                      }
                      triggerLabel="Sil"
                      onDone={() => router.refresh()}
                    />
                  </div>
                </td>
              </tr>

              {editingId === b.id && (
                <tr>
                  <td colSpan={4} style={{ padding: "0.75rem" }}>
                    <BrandForm
                      initial={b}
                      onDone={() => setEditingId(null)}
                    />
                    <BrandProducts brandId={b.id} />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}
