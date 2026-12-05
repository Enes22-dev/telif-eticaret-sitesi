"use client";

import { useState, useTransition } from "react";
import {
  addProductImageAction,
  removeProductImageAction,
} from "./actions";

// ============================================================
//  URUN GORSELI YONETIMI
//
//  MADDE (Enes talebi): yalnizca .webp kabul edilir.
//  Sayfa yukleme hizi icin site genelinde WebP standardi
//  benimsendi — buradan giren bir gorsel bu standardi
//  bozmasin diye sunucu tarafinda da dogrulaniyor.
//
//  Alt metin (SEO) ZORUNLU degil ama guclu tesvik ediliyor:
//  arama motorlari ve ekran okuyucular icin onemli.
// ============================================================

type ProductImage = {
  id: string;
  url: string;
  altText: string | null;
};

export function ProductImages({
  productId,
  images,
}: {
  productId: string;
  images: ProductImage[];
}) {
  const [list, setList] = useState(images);
  const [url, setUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function addImage() {
    setError(null);

    // MADDE 16.3 — Uzanti kontrolu istemcide UX icindir.
    // Sunucu tarafinda da ayrica dogrulanmali (imageUrlSchema).
    if (!url.toLowerCase().endsWith(".webp")) {
      setError("Yalnızca .webp uzantılı görseller kabul edilir.");
      return;
    }

    startTransition(async () => {
      const fd = new FormData();
      fd.set("productId", productId);
      fd.set("url", url);
      fd.set("altText", altText);

      const result = await addProductImageAction({ status: "idle" }, fd);

      if (result.status === "error") {
        setError(result.message);
      } else {
        setList((current) => [
          ...current,
          { id: crypto.randomUUID(), url, altText: altText || null },
        ]);
        setUrl("");
        setAltText("");
      }
    });
  }

  function removeImage(id: string) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", id);
      const result = await removeProductImageAction({ status: "idle" }, fd);

      if (result.status === "success") {
        setList((current) => current.filter((img) => img.id !== id));
      }
    });
  }

  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Ürün Görselleri</h2>
      </div>

      <div className="panel-body flex flex-col gap-4">
        {list.length > 0 && (
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {list.map((img) => (
              <div
                key={img.id}
                className="relative overflow-hidden rounded"
                style={{ border: "1px solid var(--color-line)" }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={img.altText ?? ""}
                  className="aspect-square w-full object-cover"
                />
                <button
                  type="button"
                  onClick={() => removeImage(img.id)}
                  disabled={pending}
                  className="btn btn--danger btn--sm absolute right-1 top-1"
                  aria-label="Görseli kaldır"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        )}

        <div
          className="rounded border p-3.5"
          style={{ borderColor: "var(--color-line)" }}
        >
          <p className="label mb-3">Yeni görsel ekle</p>

          {error && <p className="error mb-2">{error}</p>}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="field">
              <label className="label" htmlFor="img-url">
                Görsel adresi (.webp)
              </label>
              <input
                id="img-url"
                className="input mono"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="Medya sayfasından kopyalanan adres"
              />
              <span className="hint">
                Görseli <strong>Medya</strong> sayfasından yükleyin; dosya
                otomatik olarak WebP&apos;ye çevrilir. Sonra kartın üzerindeki
                <strong> URL</strong> butonuyla adresi kopyalayıp buraya
                yapıştırın.
              </span>
            </div>

            <div className="field">
              <label className="label" htmlFor="img-alt">
                Alt metin (SEO)
              </label>
              <input
                id="img-alt"
                className="input"
                value={altText}
                onChange={(e) => setAltText(e.target.value)}
                placeholder="Mr. demo-ahsap nargile, siyah gövde"
                maxLength={200}
              />
              <span className="hint">
                Görseli tanımlayan kısa bir açıklama. Arama motorları ve
                görme engelli kullanıcılar için önemli.
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={addImage}
            disabled={!url || pending}
            className="btn btn--gold mt-3"
          >
            {pending ? "Ekleniyor…" : "Görseli ekle"}
          </button>
        </div>
      </div>
    </div>
  );
}