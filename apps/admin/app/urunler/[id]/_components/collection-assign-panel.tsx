"use client";

import { useActionState } from "react";
import type { CollectionAssignState } from "@/app/urunler/actions";
import {
  assignCollectionAction,
  removeCollectionAction,
} from "@/app/urunler/actions";

type CollectionItem = {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
};

type ProductMini = {
  id: string;
  collections: { collectionId: string }[];
};

// ============================================================
//  KOLEKSIYON ATAMA PANELI (ProductDetail ekraninda)
//
//  - Ürün zaten hangi koleksiyonlara ait? Hemen göster.
//  - Açılır listeden yeni bir koleksiyon seç → assign
//  - Atanan koleksiyonu listeden çıkar (×) butonu
//
//  Güvenlik: action'lar server'da requireAdmin +
//  transaction + audit log yazar.
// ============================================================

export function CollectionAssignPanel({
  productId,
  product,
  collections,
}: {
  productId: string;
  product: ProductMini;
  collections: CollectionItem[];
}) {
  const assignedIds = new Set(
    product.collections.map((c) => c.collectionId),
  );

  const available = collections.filter(
    (c) => c.isActive && !assignedIds.has(c.id),
  );

  const [assignState, assignFormAction, assignPending] = useActionState<
    CollectionAssignState,
    FormData
  >(assignCollectionAction, { status: "idle" });

  const [removeState, removeFormAction, removePending] = useActionState<
    CollectionAssignState,
    FormData
  >(removeCollectionAction, { status: "idle" });

  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Koleksiyon atama</h2>
        <p className="hint">
          {assignedIds.size === 0
            ? "Bu ürün henüz bir koleksiyona ait değil."
            : `${assignedIds.size} koleksiyona atandı.`}
        </p>
      </div>

      <div className="panel-body flex flex-col gap-3">
        {/* Atanan koleksiyonlar */}
        {product.collections.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {product.collections.map((c) => (
              <form key={c.collectionId} action={removeFormAction}>
                <input type="hidden" name="productId" value={productId} />
                <input type="hidden" name="collectionId" value={c.collectionId} />
                <span className="badge badge--info flex items-center gap-1">
                  #{c.collectionId.slice(-6)}
                  <button
                    type="submit"
                    className="ml-1 rounded p-0.5 hover:bg-black/20"
                    disabled={removePending}
                    title="Koleksiyonu kaldır"
                    aria-label="Koleksiyonu kaldır"
                  >
                    ×
                  </button>
                </span>
              </form>
            ))}
          </div>
        ) : (
          <p className="text-[0.75rem]" style={{ color: "var(--color-dim)" }}>
            Atanmış koleksiyon yok.
          </p>
        )}

        {/* Yeni koleksiyon ata */}
        {available.length > 0 ? (
          <form action={assignFormAction} className="flex items-end gap-2">
            <input type="hidden" name="productId" value={productId} />
            <div className="field" style={{ minWidth: "14rem", flex: "1 1 14rem" }}>
              <label className="label" htmlFor="collectionId">
                Koleksiyona ekle
              </label>
              <select
                id="collectionId"
                name="collectionId"
                className="select"
                defaultValue=""
                required
              >
                <option value="">Seçin…</option>
                {available.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.slug})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="submit"
              className="btn btn--gold btn--sm"
              disabled={assignPending}
            >
              {assignPending ? "Ekleniyor…" : "Ekle"}
            </button>
          </form>
        ) : (
          product.collections.length > 0 && (
            <p className="text-[0.75rem]" style={{ color: "var(--color-faint)" }}>
              Tüm aktif koleksiyonlara atandı.
            </p>
          )
        )}

        {/* Durum mesajlari */}
        {assignState.status === "error" && (
          <span className="notice notice--error">{assignState.message}</span>
        )}
        {assignState.status === "success" && (
          <span className="notice notice--success">{assignState.message}</span>
        )}
        {removeState.status === "error" && (
          <span className="notice notice--error">{removeState.message}</span>
        )}
        {removeState.status === "success" && (
          <span className="notice notice--success">{removeState.message}</span>
        )}
      </div>
    </div>
  );
}
