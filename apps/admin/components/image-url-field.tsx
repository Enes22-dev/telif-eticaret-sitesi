"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { listMedia } from "@/app/medya/actions";

// ============================================================
//  GORSEL URL ALANI — dokuman 12 / 38
//
//  URUN FORMUNDA DOSYA YUKLEME YOKTUR. Bu alan yalnizca medya
//  kutuphanesindeki bir adresi tutar.
//
//  Neden boyle: ayni gorsel birden fazla urunde kullanilabilir.
//  Her urune fiziksel dosya baglamak, ayni gorseli tekrar
//  tekrar yuklemeyi ve her kopyayi ayri ayri yonetmeyi
//  zorunlu kilardi.
//
//        Media.publicUrl  →  Product gorseli
//
//  Adres iki yolla girilebilir:
//    1. "Medyadan seç" — kutuphane acilir, tiklanan gorselin
//       GERCEK publicUrl'i alana yazilir.
//    2. Elle yapistirma — medya sayfasindaki "URL" butonuyla
//       kopyalanan adres.
//
//  Her iki durumda da sunucu tarafinda imageUrlSchema adresin
//  kendi medya alanimiza ait oldugunu DOGRULAR. Buradaki
//  onizleme yalnizca kullanici icin; guvenlik kontrolu degil.
// ============================================================

type MediaItem = {
  id: string;
  originalName: string;
  publicUrl: string;
  mimeType: string;
};

/** URL'nin video oldugunu uzantidan tahmin eder — yalnizca onizleme icin. */
function looksLikeVideo(url: string): boolean {
  return /\.(mp4|webm)(\?.*)?$/i.test(url);
}

export function ImageUrlField({
  name,
  label = "Görsel URL",
  defaultValue = "",
  hint,
  error,
  required = false,
}: {
  name: string;
  label?: string;
  /** null da kabul edilir: DB alanlari cogunlukla nullable. */
  defaultValue?: string | null;
  hint?: string;
  error?: string;
  required?: boolean;
}) {
  const [url, setUrl] = useState(defaultValue ?? "");
  const [broken, setBroken] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const inputId = `gorsel-${name}`;

  // Adres degistiginde onizleme sifirlanir; onceki gorselin
  // "yuklenemedi" durumu yeni adrese yapismasin.
  function change(next: string) {
    setUrl(next);
    setBroken(false);
  }

  return (
    <div className="field">
      <label className="label" htmlFor={inputId}>
        {label}
        {required && " *"}
      </label>

      <div className="flex gap-2">
        <input
          id={inputId}
          name={name}
          className="input"
          value={url}
          maxLength={500}
          onChange={(e) => change(e.target.value)}
          required={required}
          placeholder="Medya sayfasından kopyalanan adres"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-hata` : undefined}
        />

        <button
          type="button"
          className="btn btn--ghost btn--sm"
          style={{ flex: "none" }}
          onClick={() => setPickerOpen(true)}
        >
          Medyadan seç
        </button>
      </div>

      {error && (
        <p className="error" id={`${inputId}-hata`}>
          {error}
        </p>
      )}

      {hint && !error && <p className="hint">{hint}</p>}

      {/* ---------- ONIZLEME — dokuman 38 ---------- */}
      {url.trim() !== "" && (
        <div className="preview">
          {broken ? (
            <div
              className="thumb thumb--empty"
              style={{ width: "4.5rem", height: "4.5rem" }}
            >
              ✕
            </div>
          ) : looksLikeVideo(url) ? (
            <video
              src={url}
              muted
              playsInline
              preload="metadata"
              style={{ width: "4.5rem", height: "4.5rem", objectFit: "cover" }}
              onError={() => setBroken(true)}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={url}
              alt="Seçilen görselin önizlemesi"
              onError={() => setBroken(true)}
              onLoad={() => setBroken(false)}
            />
          )}

          <div className="min-w-0">
            {broken ? (
              <p className="error" style={{ margin: 0 }}>
                Görsel yüklenemedi. URL&apos;yi kontrol edin.
              </p>
            ) : (
              <p className="hint" style={{ margin: 0 }}>
                Önizleme
              </p>
            )}
            <p
              className="mono text-[0.6875rem]"
              style={{
                margin: "0.25rem 0 0",
                color: "var(--color-faint)",
                overflowWrap: "anywhere",
              }}
            >
              {url}
            </p>
          </div>
        </div>
      )}

      {pickerOpen && (
        <MediaPicker
          onClose={() => setPickerOpen(false)}
          onPick={(picked) => {
            change(picked);
            setPickerOpen(false);
          }}
        />
      )}
    </div>
  );
}

// ============================================================
//  MEDYA SECICI PENCERESI
//
//  Kutuphaneyi form icinden acar. Liste server action ile
//  cekilir (listMedia zaten requireAdmin yapiyor).
// ============================================================

function MediaPicker({
  onClose,
  onPick,
}: {
  onClose: () => void;
  onPick: (url: string) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [query, setQuery] = useState("");
  const [failed, setFailed] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    dialogRef.current?.showModal();
  }, []);

  function load(q: string) {
    startTransition(async () => {
      try {
        setFailed(false);
        const result = await listMedia({ q: q || undefined, perPage: 50 });
        setItems(result.items);
      } catch {
        // MADDE 21 — ic hata detayi gosterilmez.
        setFailed(true);
        setItems([]);
      }
    });
  }

  // Ilk acilista yukle. Arama sonraki cagrilarla yenilenir.
  useEffect(() => {
    load("");
  }, []); // yalnizca acilista


  return (
    <dialog
      ref={dialogRef}
      className="modal"
      style={{ width: "min(52rem, calc(100vw - 2rem))" }}
      onClose={onClose}
      onCancel={onClose}
      aria-label="Medya kütüphanesi"
    >
      <div className="modal-body" style={{ maxHeight: "70vh", overflowY: "auto" }}>
        <h2 className="modal-title">Medyadan seç</h2>

        <div className="flex gap-2" style={{ margin: "0.75rem 0 1rem" }}>
          <input
            className="input"
            value={query}
            maxLength={100}
            placeholder="Dosya adına göre ara…"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              // Enter form gondermesin — bu pencere bir formun
              // ICINDE acilabiliyor ve Enter urunu kaydederdi.
              if (e.key === "Enter") {
                e.preventDefault();
                load(query);
              }
            }}
          />
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => load(query)}
            disabled={pending}
          >
            Ara
          </button>
        </div>

        {items === null || pending ? (
          <p className="empty">Görseller yükleniyor…</p>
        ) : failed ? (
          <p className="notice notice--error">
            Görseller yüklenemedi. Lütfen tekrar deneyin.
          </p>
        ) : items.length === 0 ? (
          <p className="empty">
            Görsel bulunamadı. Medya sayfasından yükleyebilirsiniz.
          </p>
        ) : (
          <div className="media-grid">
            {items.map((m) => {
              const isVideo = m.mimeType.startsWith("video/");
              return (
                <button
                  key={m.id}
                  type="button"
                  className="media-card media-card--pickable"
                  style={{ padding: 0, textAlign: "left", cursor: "pointer" }}
                  onClick={() => onPick(m.publicUrl)}
                >
                  <span className="media-card__frame" style={{ display: "block" }}>
                    {isVideo ? (
                      <video src={m.publicUrl} muted playsInline preload="metadata" />
                    ) : (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={m.publicUrl} alt={m.originalName} loading="lazy" />
                    )}
                  </span>
                  <span className="media-card__meta" style={{ display: "block" }}>
                    <span className="media-card__name" title={m.originalName}>
                      {m.originalName}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="modal-foot">
        <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
          Kapat
        </button>
      </div>
    </dialog>
  );
}
