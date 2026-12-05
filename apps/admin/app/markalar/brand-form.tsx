"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  createBrandAction,
  updateBrandAction,
  type CatalogState,
} from "./actions";
import { ImageUrlField } from "@/components/image-url-field";
import { useToast } from "@/components/toast";

// ============================================================
//  MARKA FORMU (Madde 34 — Marka sekmesi)
//
//  Enes talebi E2: (Telif)-ETicaret-Sitesi / demo-sade / demo-klasik / demo-modern buradan
//  girilir. Backend markayi slug ile dogrular; ayni slug
//  P2002 hatasi -> "Bu marka zaten var".
//
//  GUvenlik: requireAdmin + brandSchema; mass assignment yok.
// ============================================================

type Brand = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string;
  isActive: boolean;
};

export function BrandForm({
  initial,
  onDone,
}: {
  initial?: Brand;
  onDone?: () => void;
}) {
  const isEdit = Boolean(initial?.id);
  const action = isEdit ? updateBrandAction : createBrandAction;
  const [state, formAction, pending] = useActionState<CatalogState, FormData>(
    action,
    { status: "idle" },
  );

  const router = useRouter();
  const { toast } = useToast();

  useEffect(() => {
    if (state.status === "success") {
      toast(state.message, "ok");
      router.refresh();
      onDone?.();
    }
    if (state.status === "error") {
      toast(state.message, "err");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const v: Brand = initial ?? { id: "", name: "", slug: "", logoUrl: "", isActive: true };
  const fe = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="panel-title">{isEdit ? "Marka düzenle" : "Yeni marka"}</h2>
      </div>
      <div className="panel-body grid gap-3 sm:grid-cols-2">
        <form action={formAction} className="contents">
          {isEdit && <input type="hidden" name="id" value={initial!.id} />}
          {state.status === "error" && (
            <div className="notice notice--error sm:col-span-2">{state.message}</div>
          )}
          {state.status === "success" && (
            <div className="notice notice--success sm:col-span-2">{state.message}</div>
          )}

          <div className="field">
            <label className="label" htmlFor="b-name">
              Marka adı *
            </label>
            <input id="b-name" name="name" className="input" defaultValue={v.name} required maxLength={80} placeholder="örn. (Telif)-ETicaret-Sitesi" />
            {fe?.name && <span className="error">{fe.name[0]}</span>}
          </div>

          <div className="field">
            <label className="label" htmlFor="b-slug">
              Slug
            </label>
            <input id="b-slug" name="slug" className="input mono" defaultValue={v.slug} placeholder="telif-eticaret" maxLength={90} />
          </div>

          <div className="field sm:col-span-2">
            <ImageUrlField
              name="logoUrl"
              label="Marka logosu"
              defaultValue={v.logoUrl}
              hint="Medya sayfasından yükleyip URL butonuyla adresi kopyalayın."
            />
          </div>

          <label className="check">
            <input type="checkbox" name="isActive" className="checkbox" defaultChecked={v.isActive} />
            Aktif
          </label>

          <div className="flex items-center gap-2">
            <button type="submit" className="btn btn--gold btn--sm" disabled={pending}>
              {pending ? "…" : isEdit ? "Kaydet" : "Oluştur"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
