"use client";

import { Fragment, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  deleteCategoryAction,
  duplicateCategoryAction,
  toggleCategoryActiveAction,
} from "./actions";
import {
  CategoryForm,
  type CategoryOption,
  type CategoryValues,
  type PageOption,
} from "./category-form";
import { ConfirmAction } from "@/components/confirm-action";
import { useToast } from "@/components/toast";

// ============================================================
//  KATEGORI TABLOSU — dokuman 2
//
//  Kolonlar: İsim · Slug · Üst Kategori · Durum · İşlemler
//  İşlemler: Düzenle · Kopyala · Sil
//
//  Duzenleme AYNI SAYFADA acilir. Ayri bir /kategoriler/[id]
//  sayfasi, iki kategoriyi arka arkaya duzeltmek icin surekli
//  ileri-geri gitmeyi gerektirirdi.
// ============================================================

export type CategoryRow = CategoryValues & {
  parentName: string | null;
  /** Bagli oldugu sayfanin adi. null ise sayfa atanmamis. */
  pageName: string | null;
  productCount: number;
  /** Ana kategori mi (girintilendirme icin). */
  depth: 0 | 1;
};

export function CategoryTable({
  rows,
  options,
  pages,
}: {
  rows: CategoryRow[];
  options: CategoryOption[];
  pages: PageOption[];
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const router = useRouter();
  const { toast } = useToast();

  /** Kopyala ve durum degistirme icin ortak sarmalayici. */
  function run(
    id: string,
    action: (fd: FormData) => Promise<{ ok: boolean; message: string }>,
  ) {
    // Ayni satirda ikinci tiklamayi engelle — dokuman 43.
    if (busyId) return;
    setBusyId(id);

    startTransition(async () => {
      try {
        const fd = new FormData();
        fd.set("id", id);
        const result = await action(fd);
        toast(result.message, result.ok ? "ok" : "err");
        if (result.ok) router.refresh();
      } catch {
        toast("İşlem tamamlanamadı. Lütfen tekrar deneyin.", "err");
      } finally {
        setBusyId(null);
      }
    });
  }

  if (rows.length === 0) {
    return <p className="empty">Henüz kategori yok. Sağdaki formdan ekleyin.</p>;
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>İsim</th>
            <th>Sayfa</th>
            <th>Slug</th>
            <th>Üst kategori</th>
            <th className="num">Ürün</th>
            <th>Durum</th>
            <th aria-label="İşlemler" />
          </tr>
        </thead>

        <tbody>
          {rows.map((row) => {
            const busy = busyId === row.id;

            return (
              <Fragment key={row.id}>
                <tr>
                  <td>
                    <span
                      style={
                        row.depth === 1
                          ? { paddingLeft: "1.25rem", color: "var(--color-dim)" }
                          : undefined
                      }
                    >
                      {/* Alt kategori isareti — hiyerarsi tabloda da gorunsun */}
                      {row.depth === 1 && (
                        <span
                          aria-hidden="true"
                          style={{ marginRight: "0.375rem", color: "var(--color-faint)" }}
                        >
                          └
                        </span>
                      )}
                      {row.name}
                    </span>
                  </td>

                  <td>
                    {row.pageName ? (
                      <span style={{ color: "var(--color-dim)" }}>
                        {row.pageName}
                      </span>
                    ) : (
                      /*
                        Sayfasi olmayan kategori musteri tarafinda
                        HIC GORUNMEZ. Bunu sessizce gecmek, "kategoriyi
                        ekledim ama sitede yok" sorusuna yol aciyor.
                      */
                      <span className="badge badge--warn">
                        <span className="dot" aria-hidden="true" />
                        Sayfa yok
                      </span>
                    )}
                  </td>

                  <td className="mono" style={{ color: "var(--color-dim)" }}>
                    {row.slug}
                  </td>

                  <td style={{ color: "var(--color-dim)" }}>
                    {row.parentName ?? "—"}
                  </td>

                  <td className="num mono">{row.productCount}</td>

                  <td>
                    {/*
                      Durum dogrudan listeden degistirilebilir
                      (dokuman 2). Rozet aynı zamanda butondur;
                      metni ne oldugunu soyler, title ne olacagini.
                    */}
                    <button
                      type="button"
                      className={`badge ${row.isActive ? "badge--ok" : "badge--muted"}`}
                      style={{ border: "none", cursor: "pointer", font: "inherit" }}
                      onClick={() => run(row.id, toggleCategoryActiveAction)}
                      disabled={busy}
                      title={
                        row.isActive ? "Yayından kaldır" : "Yayına al"
                      }
                    >
                      <span className="dot" aria-hidden="true" />
                      {row.isActive ? "Yayında" : "Pasif"}
                    </button>
                  </td>

                  <td>
                    <div className="row-actions">
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() =>
                          setEditingId(editingId === row.id ? null : row.id)
                        }
                      >
                        {editingId === row.id ? "Kapat" : "Düzenle"}
                      </button>

                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => run(row.id, duplicateCategoryAction)}
                        disabled={busy}
                      >
                        {busy ? "…" : "Kopyala"}
                      </button>

                      <ConfirmAction
                        action={deleteCategoryAction}
                        fields={{ id: row.id }}
                        title="Kategoriyi sil"
                        message={`"${row.name}" kategorisini silmek istediğinize emin misiniz?`}
                        warning={
                          row.productCount > 0
                            ? `Bu kategoride ${row.productCount} ürün var. Önce ürünleri taşımanız gerekiyor.`
                            : undefined
                        }
                        triggerLabel="Sil"
                        onDone={() => router.refresh()}
                      />
                    </div>
                  </td>
                </tr>

                {/* Duzenleme paneli satirin hemen ALTINDA acilir:
                    hangi kaydi duzenledigi gozden kacmasin. */}
                {editingId === row.id && (
                  <tr>
                    <td colSpan={7} style={{ padding: "0.75rem" }}>
                      <CategoryForm
                        mode="edit"
                        categories={options}
                        pages={pages}
                        values={row}
                        onDone={() => setEditingId(null)}
                      />
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
