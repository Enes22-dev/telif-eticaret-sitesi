"use client";

import { useState, useTransition } from "react";
import { convertToWebpAction, type ConvertState } from "./actions";

// ============================================================
//  GORSEL DONUSTURUCU — SISTEM ARACI
//
//  Herhangi bir PNG/JPG/GIF'i WebP'ye cevirir. Yonetici,
//  urun veya sayfa gorseli eklemeden once buradan gecirip
//  hazir WebP dosyasini indirebilir.
// ============================================================

const PRESETS = [
  { label: "Kart görseli (600×600)", width: 600 },
  { label: "Ürün görseli (1200×1200)", width: 1200 },
  { label: "Hero görseli (1920×1080)", width: 1920 },
  { label: "Orijinal boyut", width: 0 },
];

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function WebpConverter() {
  const [file, setFile] = useState<File | null>(null);
  const [maxWidth, setMaxWidth] = useState(600);
  const [quality, setQuality] = useState(85);
  const [state, setState] = useState<ConvertState>({ status: "idle" });
  const [pending, startTransition] = useTransition();

  function convert() {
    if (!file) return;

    const fd = new FormData();
    fd.set("file", file);
    fd.set("maxWidth", String(maxWidth));
    fd.set("quality", String(quality));

    startTransition(async () => {
      const result = await convertToWebpAction({ status: "idle" }, fd);
      setState(result);
    });
  }

  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Görsel Dönüştürücü — PNG/JPG → WebP</h2>
      </div>

      <div className="panel-body flex flex-col gap-4">
        <p className="hint">
          WebP, aynı kalitede PNG veya JPG&apos;den genelde %25–50 daha küçük
          dosya boyutu verir. Sayfa yükleme hızını artırmak için ürün ve sayfa
          görsellerini buradan geçirip WebP olarak indirin.
        </p>

        <div className="field">
          <label className="label" htmlFor="file">
            Görsel seç
          </label>
          <input
            id="file"
            type="file"
            accept=".png,.jpg,.jpeg,.gif"
            className="input"
            onChange={(e) => {
              setFile(e.target.files?.[0] ?? null);
              setState({ status: "idle" });
            }}
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="field">
            <label className="label" htmlFor="preset">
              Boyut ön ayarı
            </label>
            <select
              id="preset"
              className="select"
              value={maxWidth}
              onChange={(e) => setMaxWidth(Number(e.target.value))}
            >
              {PRESETS.map((p) => (
                <option key={p.width} value={p.width}>
                  {p.label}
                </option>
              ))}
            </select>
            <span className="hint">
              Görsel bu genişliği aşıyorsa küçültülür. Küçük görsel
              büyütülmez.
            </span>
          </div>

          <div className="field">
            <label className="label" htmlFor="quality">
              Kalite: {quality}
            </label>
            <input
              id="quality"
              type="range"
              min={50}
              max={100}
              value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              className="w-full"
            />
            <span className="hint">
              85 çoğu görsel için ideal denge noktası.
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={convert}
          disabled={!file || pending}
          className="btn btn--gold self-start"
        >
          {pending ? "Dönüştürülüyor…" : "WebP'ye dönüştür"}
        </button>

        {state.status === "error" && (
          <div className="notice notice--error">{state.message}</div>
        )}

        {state.status === "success" && (
          <div className="notice notice--success">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p style={{ color: "var(--color-text)" }}>
                  {formatSize(state.originalSize)} → {formatSize(state.newSize)}
                  {"  "}
                  <span style={{ color: "var(--color-ok)" }}>
                    (%
                    {Math.round(
                      (1 - state.newSize / state.originalSize) * 100,
                    )}{" "}
                    küçüldü)
                  </span>
                </p>
              </div>

              <a
                href={state.dataUrl}
                download={state.filename}
                className="btn btn--gold btn--sm"
              >
                İndir ({state.filename})
              </a>
            </div>

            <div className="mt-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={state.dataUrl}
                alt="Dönüştürülmüş görsel önizleme"
                className="max-h-64 rounded"
                style={{ border: "1px solid var(--color-line)" }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}