"use client";

import { useActionState } from "react";
import {
  createCollectionAction,
  updateCollectionAction,
  archiveCollectionAction,
  type CatalogState,
} from "./collection-actions";

// ============================================================
//  KOLEKSIYON FORMU (Madde 34 — Koleksiyon sekmesi)
//
//  GUvenlik: requireAdmin + collectionSchema; mass assignment yok.
// ============================================================

type Coll = {
  id: string;
  name: string;
  slug: string;
  imageUrl: string;
  isActive: boolean;
};

export function CollectionForm({ initial }: { initial?: Coll }) {
  const isEdit = Boolean(initial?.id);
  const action = isEdit ? updateCollectionAction : createCollectionAction;
  const [state, formAction, pending] = useActionState<CatalogState, FormData>(
    action,
    { status: "idle" },
  );

  const v: Coll = initial ?? { id: "", name: "", slug: "", imageUrl: "", isActive: true };
  const fe = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <form action={formAction} className="panel">
      <div className="panel-head">
        <h2 className="panel-title">{isEdit ? "Koleksiyon düzenle" : "Yeni koleksiyon"}</h2>
      </div>
      <div className="panel-body grid gap-3 sm:grid-cols-2">
        {isEdit && <input type="hidden" name="id" value={initial!.id} />}
        {state.status === "error" && (
          <div className="notice notice--error sm:col-span-2">{state.message}</div>
        )}
        {state.status === "success" && (
          <div className="notice notice--success sm:col-span-2">{state.message}</div>
        )}

        <div className="field">
          <label className="label" htmlFor="co-name">
            Ad *
          </label>
          <input id="co-name" name="name" className="input" defaultValue={v.name} required maxLength={80} />
          {fe?.name && <span className="error">{fe.name[0]}</span>}
        </div>

        <div className="field">
          <label className="label" htmlFor="co-slug">
            Slug
          </label>
          <input id="co-slug" name="slug" className="input mono" defaultValue={v.slug} placeholder="otomatik" maxLength={90} />
        </div>

        <div className="field sm:col-span-2">
          <label className="label" htmlFor="co-image">
            Görsel URL
          </label>
          <input id="co-image" name="imageUrl" className="input" defaultValue={v.imageUrl} maxLength={500} />
        </div>

        <label className="check">
          <input type="checkbox" name="isActive" className="checkbox" defaultChecked={v.isActive} />
          Aktif
        </label>

        <div className="flex items-center gap-2">
          <button type="submit" className="btn btn--gold btn--sm" disabled={pending}>
            {pending ? "…" : isEdit ? "Kaydet" : "Oluştur"}
          </button>
          {isEdit && <ArchiveButton id={initial!.id} name={v.name} />}
        </div>
      </div>
    </form>
  );
}

function ArchiveButton({ id, name }: { id: string; name: string }) {
  const [state, formAction, pending] = useActionState<CatalogState, FormData>(
    archiveCollectionAction,
    { status: "idle" },
  );
  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="btn btn--danger btn--sm"
        disabled={pending}
        onClick={(e) => {
          if (!confirm(`"${name}" koleksiyonunu arşivlemek istediğinize emin misiniz?`)) {
            e.preventDefault();
          }
        }}
      >
        {pending ? "…" : "Arşivle"}
      </button>
    </form>
  );
}
