"use client";

import { useActionState, useRef } from "react";
import {
  previewCsvAction,
  commitCsvAction,
  type CsvState,
} from "./csv-actions";

// ============================================================
//  CSV TOPLU URUN YUKLEME (Madde 33 / Madde 16.3)
//
//  Iki asamali: once previewCsvAction (yazma YOK, dogrular),
//  sonra commitCsvAction (onaylanan satirlari yazar).
//  Formula injection korumasi backend'de (sanitizeCell).
//
//  GUvenlik:
//   - preview/commit requireAdmin.
//   - Dosya boyutu 2MB, max 1000 satir (backend sinirlar).
//   - commit yalnizca dogrulanmis satirlari yazar; hatali
//     satirlar ATLANACAK (onizlemede kirmizi).
// ============================================================

export function CsvUploader() {
  const [preview, previewAction, previewing] = useActionState<
    CsvState,
    FormData
  >(previewCsvAction, { status: "idle" });

  // commit kendi state'inde; onceki onizlemeyi koruyoruz.
  const [commit, commitAction, committing] = useActionState<
    CsvState,
    FormData
  >(commitCsvAction, { status: "idle" });

  return (
    <div className="flex flex-col gap-4">
      {/* 1. ADIM: YUKLE + ONIZLE */}
      <form action={previewAction} className="panel">
        <div className="panel-head">
          <h2 className="panel-title">1. Dosya seç ve önizle</h2>
        </div>
        <div className="panel-body grid gap-3">
          <div className="field">
            <label className="label" htmlFor="csv">
              CSV dosyası
            </label>
            <input
              id="csv"
              type="file"
              name="file"
              accept=".csv,text/csv"
              className="input"
              required
            />
            <span className="hint">
              <strong>Zorunlu sütunlar:</strong> urun_adi, sku, varyant_adi,
              fiyat, stok, kategori_slug
              <br />
              <strong>Opsiyonel:</strong> sayfa_slug, marka_slug, aciklama
              <br />
              Aynı kategori adı birden fazla sayfada varsa{" "}
              <code className="mono">sayfa_slug</code> sütunu zorunlu olur —
              hangi markanın kategorisi olduğu belirsiz kalmasın.
              <br />
              En fazla 2 MB, 1000 satır.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button type="submit" className="btn btn--gold btn--sm" disabled={previewing}>
              {previewing ? "Okunuyor…" : "Önizle"}
            </button>
            <a
              href="/ornek-urunler.csv"
              className="link"
              download
              style={{ marginLeft: "auto" }}
            >
              Şablon indir
            </a>
          </div>

          {preview.status === "error" && (
            <div className="notice notice--error">{preview.message}</div>
          )}
        </div>
      </form>

      {/* 2. ADIM: SONUC TABLOSU */}
      {preview.status === "preview" && (
        <div className="panel">
          <div className="panel-head">
            <h2 className="panel-title">2. Önizleme sonucu</h2>
          </div>
          <div className="panel-body grid gap-3">
            <div className="notice notice--warn">{preview.message}</div>

            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Ürün</th>
                    <th>SKU</th>
                    <th className="num">Fiyat</th>
                    <th className="num">Stok</th>
                    <th>Kategori</th>
                    <th>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r) => (
                    <tr key={r.line} style={r.errors.length > 0 ? { color: "var(--color-danger)" } : undefined}>
                      <td className="mono">{r.line}</td>
                      <td>{r.name}</td>
                      <td className="mono">{r.sku}</td>
                      <td className="num mono">{r.price}</td>
                      <td className="num mono">{r.stock}</td>
                      <td className="mono">
                        {/* Sayfa da gosteriliyor: ayni kategori adi
                            birden fazla sayfada olabilir, onizlemede
                            hangisi oldugu belli olmali. */}
                        {r.pageSlug ? `${r.pageSlug}/${r.categorySlug}` : r.categorySlug}
                      </td>
                      <td>
                        {r.errors.length > 0 ? (
                          <span className="badge badge--danger" title={r.errors.join("\n")}>
                            {r.errors.length} hata
                          </span>
                        ) : (
                          <span className="badge badge--ok">Tamam</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* 3. ADIM: UYGULA — ayni dosyayi tekrar gonder */}
            <form action={commitAction} className="flex items-center gap-2">
              <input
                type="file"
                name="file"
                accept=".csv,text/csv"
                className="input"
                required
                style={{ maxWidth: "18rem" }}
              />
              <button type="submit" className="btn btn--gold btn--sm" disabled={committing}>
                {committing ? "Yükleniyor…" : "Onaylı satırları uygula"}
              </button>
            </form>

            {commit.status === "success" && (
              <div className="notice notice--success">{commit.message}</div>
            )}
            {commit.status === "error" && (
              <div className="notice notice--error">{commit.message}</div>
            )}
            {commit.status === "preview" && (
              <div className="notice notice--warn">{commit.message}</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
