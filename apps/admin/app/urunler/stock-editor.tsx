"use client";

import { useActionState, useRef } from "react";
import { updateStockAction, type ProductState } from "./actions";

// ============================================================
//  HIZLI STOK GUNCELLEME (Madde 31)
//
//  Her varyant icin ayri form + ayri state. Tek bir buyuk
//  form degil; boylece bir varyantin hatasi digerini
//  etkilemez ve sayfa yenilenmez.
//
//  GUvenlik:
//   - updateStockAction zaten requireAdmin + rezerve stok
//     kontrolu yapiyor. Client sadece arayuz.
//   - Input type=number, min=0; schema da integer>=0 zorlar.
// ============================================================

type Variant = { id: string; sku: string; stock: number };

export function StockEditor({
  productId,
  variants,
}: {
  productId: string;
  variants: Variant[];
}) {
  if (variants.length === 1) {
    return <StockField productId={productId} variant={variants[0]} />;
  }

  // Birden fazla varyant: satir ici tek sayi anlamsiz,
  // toplam goster ve detaya yonlendir.
  const total = variants.reduce((s, v) => s + v.stock, 0);
  return (
    <span
      className="mono"
      title={variants.map((v) => `${v.sku}: ${v.stock}`).join("\n")}
    >
      {total}
      <span style={{ color: "var(--color-faint)" }}> · {variants.length} v.</span>
    </span>
  );
}

function StockField({
  productId,
  variant,
}: {
  productId: string;
  variant: Variant;
}) {
  const [state, formAction, pending] = useActionState<
    ProductState,
    FormData
  >(updateStockAction, { status: "idle" });

  const inputRef = useRef<HTMLInputElement>(null);

  // Kisa Enter akisi: form submit edilir, basariliysa input
  // oldugu gibi kalsin (degisiklik gerekmiyorsa).
  return (
    <form action={formAction} className="flex items-center gap-1.5">
      <input type="hidden" name="id" value={variant.id} />
      <input
        ref={inputRef}
        type="number"
        name="stock"
        min={0}
        defaultValue={variant.stock}
        className="input mono"
        style={{ width: "4.5rem", padding: "0.25rem 0.375rem", fontSize: "0.75rem" }}
        aria-label={`${variant.sku} stoğu`}
        aria-invalid={state.status === "error"}
      />
      <button
        type="submit"
        className="btn btn--ghost btn--sm"
        style={{ padding: "0.25rem 0.5rem" }}
        disabled={pending}
        title="Stok güncelle"
      >
        {pending ? "…" : "✓"}
      </button>
      {state.status === "error" && (
        <span className="error" role="alert">
          {state.message}
        </span>
      )}
    </form>
  );
}
