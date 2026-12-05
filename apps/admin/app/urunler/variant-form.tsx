"use client";

import { useActionState } from "react";
import {
  createVariantAction,
  updateVariantAction,
  archiveVariantAction,
  type ProductState,
} from "./actions";

// ============================================================
//  VARYANT EKLEME / GUNCELLEME / ARSIVLEME (Madde 32)
//
//  Her varyantin KENDI stok ve fiyati var (Madde 6.1).
//  SKU unique; backend P2002'de "Bu SKU zaten kullaniliyor"
//  dondurur.
//
//  GUvenlik:
//   - Tum action'lar requireAdmin + Zod variantSchema.
//   - Client price/stock degistiremez (server tarafinda
//     Decimal ile yeniden hesaplanir).
// ============================================================

export function VariantForm({ productId }: { productId: string }) {
  const [state, formAction, pending] = useActionState<ProductState, FormData>(
    createVariantAction,
    { status: "idle" },
  );

  return (
    <form action={formAction} className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Yeni varyant</h2>
      </div>
      <div className="panel-body grid gap-3 sm:grid-cols-3">
        {state.status === "error" && (
          <div className="notice notice--error sm:col-span-3">{state.message}</div>
        )}
        {state.status === "success" && (
          <div className="notice notice--success sm:col-span-3">{state.message}</div>
        )}

        <input type="hidden" name="productId" value={productId} />

        <div className="field">
          <label className="label" htmlFor="v-name">
            Varyant adı *
          </label>
          <input id="v-name" name="name" className="input" required maxLength={120} />
        </div>

        <div className="field">
          <label className="label" htmlFor="v-sku">
            SKU *
          </label>
          <input
            id="v-sku"
            name="sku"
            className="input mono"
            required
            maxLength={50}
            style={{ textTransform: "uppercase" }}
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="v-price">
            Fiyat (₺) *
          </label>
          <input
            id="v-price"
            name="price"
            className="input mono"
            required
            inputMode="decimal"
            placeholder="0.00"
          />
        </div>

        <details className="sm:col-span-3">
          <summary className="label" style={{ cursor: "pointer" }}>
            Varyant adı çevirileri (isteğe bağlı)
          </summary>
          <div className="mt-2 grid gap-3 sm:grid-cols-3">
            <div className="field">
              <label className="label" htmlFor="v-name-en">İngilizce</label>
              <input id="v-name-en" name="nameEn" className="input" maxLength={100} lang="en" />
            </div>
            <div className="field">
              <label className="label" htmlFor="v-name-ru">Rusça</label>
              <input id="v-name-ru" name="nameRu" className="input" maxLength={100} lang="ru" />
            </div>
            <div className="field">
              <label className="label" htmlFor="v-name-ar">Arapça</label>
              <input id="v-name-ar" name="nameAr" className="input" maxLength={100} lang="ar" dir="rtl" />
            </div>
          </div>
          <p className="hint mt-1">Boş bırakılan dilde Türkçe ad gösterilir.</p>
        </details>

        <div className="field">
          <label className="label" htmlFor="v-color">
            Renk
          </label>
          <input id="v-color" name="colorName" className="input" maxLength={60} />
        </div>

        <div className="field">
          <label className="label" htmlFor="v-size">
            Boy / Ebat
          </label>
          <input id="v-size" name="sizeName" className="input" maxLength={60} />
        </div>

        <div className="field">
          <label className="label" htmlFor="v-stock">
            Stok *
          </label>
          <input
            id="v-stock"
            name="stock"
            className="input mono"
            required
            type="number"
            min={0}
            defaultValue={0}
          />
        </div>

        <div className="flex items-end sm:col-span-3">
          <button type="submit" className="btn btn--gold btn--sm" disabled={pending}>
            {pending ? "Ekleniyor…" : "Varyant ekle"}
          </button>
        </div>
      </div>
    </form>
  );
}

export function VariantRow({
  variant,
}: {
  variant: {
    id: string;
    sku: string;
    name: string;
    nameEn: string | null;
    nameRu: string | null;
    nameAr: string | null;
    colorName: string | null;
    sizeName: string | null;
    price: string;
    stock: number;
    isActive: boolean;
  };
}) {
  const [state, formAction, pending] = useActionState<ProductState, FormData>(
    updateVariantAction,
    { status: "idle" },
  );
  const [archiveState, archiveAction, archiving] = useActionState<
    ProductState,
    FormData
  >(archiveVariantAction, { status: "idle" });

  return (
    <tr>
      <td className="mono">{variant.sku}</td>
      <td>
        <input
          type="hidden"
          name="id"
          form={`vf-${variant.id}`}
          value={variant.id}
        />
        <input
          id={`vf-${variant.id}`}
          name="name"
          form={`vf-${variant.id}`}
          className="input"
          defaultValue={variant.name}
          style={{ maxWidth: "10rem" }}
        />
        <span className="block text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
          {[variant.colorName, variant.sizeName].filter(Boolean).join(" · ") || "—"}
        </span>
        <details className="mt-1">
          <summary className="text-[0.6875rem]" style={{ cursor: "pointer", color: "var(--color-faint)" }}>
            Çeviriler{[variant.nameEn, variant.nameRu, variant.nameAr].filter(Boolean).length
              ? ` (${[variant.nameEn, variant.nameRu, variant.nameAr].filter(Boolean).length}/3)`
              : ""}
          </summary>
          <div className="mt-1 flex flex-col gap-1">
            {(
              [
                ["nameEn", "EN", variant.nameEn, "en"],
                ["nameRu", "RU", variant.nameRu, "ru"],
                ["nameAr", "AR", variant.nameAr, "ar"],
              ] as const
            ).map(([field, label, value, lang]) => (
              <input
                key={field}
                name={field}
                form={`vf-${variant.id}`}
                className="input"
                defaultValue={value ?? ""}
                placeholder={label}
                aria-label={`Varyant adı (${label})`}
                maxLength={100}
                lang={lang}
                dir={lang === "ar" ? "rtl" : "ltr"}
                style={{ maxWidth: "10rem" }}
              />
            ))}
          </div>
        </details>
      </td>
      <td className="num mono">
        <input
          name="price"
          form={`vf-${variant.id}`}
          className="input mono"
          defaultValue={variant.price}
          inputMode="decimal"
          style={{ width: "6rem", display: "inline-block" }}
        />
      </td>
      <td className="num mono">
        <input
          name="stock"
          form={`vf-${variant.id}`}
          className="input mono"
          type="number"
          min={0}
          defaultValue={variant.stock}
          style={{ width: "5rem", display: "inline-block" }}
        />
      </td>
      <td>
        <form id={`vf-${variant.id}`} action={formAction} className="inline-flex items-center gap-1.5">
          <button
            type="submit"
            className="btn btn--ghost btn--sm"
            disabled={pending}
            title="Varyantı güncelle"
          >
            {pending ? "…" : "Kaydet"}
          </button>
        </form>
        {state.status === "error" && (
          <span className="error block">{state.message}</span>
        )}
      </td>
      <td>
        <form action={archiveAction}>
          <input type="hidden" name="id" value={variant.id} />
          <button
            type="submit"
            className="link"
            style={{ color: "var(--color-faint)" }}
            disabled={archiving}
            onClick={(e) => {
              if (!confirm(`${variant.sku} varyantını arşivlemek istediğinize emin misiniz?`)) {
                e.preventDefault();
              }
            }}
          >
            Arşivle
          </button>
        </form>
        {archiveState.status === "error" && (
          <span className="error block">{archiveState.message}</span>
        )}
      </td>
    </tr>
  );
}
