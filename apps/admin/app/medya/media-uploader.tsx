"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { uploadMediaAction } from "./actions";
import { useToast } from "@/components/toast";

// ============================================================
//  MEDYA YUKLEME ALANI — dokuman 14 / 15 / 39
//
//  Birden fazla dosya secilebilir. Dosyalar SIRAYLA gonderilir,
//  hepsi bir arada degil:
//
//    - Her dosya sunucuda sharp ile yeniden kodlaniyor. On
//      dosya ayni anda gonderilirse on paralel kodlama baslar
//      ve sunucu belleginin tavanina vurur.
//    - Sirali gonderimde her dosyanin durumu ayri gorunur;
//      biri reddedilirse digerleri etkilenmez.
//
//  2 MB kontrolu BURADA DA yapilir. Bu kontrol guvenlik
//  degil, KULLANICI DENEYIMIDIR: 10 MB'lik dosyayi yukleyip
//  sonunda reddedilmesindense hemen soylemek daha iyi.
//  Asil kontrol sunucuda; tarayici kontrolu atlatilabilir.
// ============================================================

const MAX_BYTES = 2 * 1024 * 1024;

// Video — yalnizca tanitim penceresi (popup) icin. Kisa,
// sessiz bir klip; 10 MB fazlasiyla yeter ve ziyaretci
// beklemez (bkz. packages/core/src/storage/validate.ts —
// bu deger oradaki MAX_VIDEO_BYTES ile ayni olmali).
const MAX_VIDEO_BYTES = 10 * 1024 * 1024;

const ACCEPT =
  "image/png,image/jpeg,image/webp,image/avif,image/gif,video/mp4,video/webm";

type Row = {
  key: string;
  name: string;
  /** 0-100. Gercek bayt ilerlemesi degil, asama gostergesi. */
  progress: number;
  state: "bekliyor" | "yukleniyor" | "tamam" | "hata";
  note?: string;
};

function bytesToText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function MediaUploader() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();

  const router = useRouter();
  const { toast } = useToast();

  function patch(key: string, next: Partial<Row>) {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...next } : r)));
  }

  async function upload(files: File[]) {
    if (files.length === 0 || busy) return;

    setBusy(true);

    // Anahtar dosya adindan DEGIL sayactan uretilir: ayni adli
    // iki dosya secilirse satirlar birbirine karismasin.
    const stamp = Date.now();
    const queue: { key: string; file: File }[] = files.map((file, i) => ({
      key: `${stamp}-${i}`,
      file,
    }));

    setRows(
      queue.map(({ key, file }) => ({
        key,
        name: file.name,
        progress: 0,
        state: "bekliyor" as const,
      })),
    );

    let ok = 0;
    let failed = 0;

    for (const { key, file } of queue) {
      // Erken elek — sunucuya hic gitmesin.
      const isVideo = file.type.startsWith("video/");
      const max = isVideo ? MAX_VIDEO_BYTES : MAX_BYTES;

      if (file.size > max) {
        patch(key, {
          state: "hata",
          progress: 100,
          note: isVideo
            ? `${MAX_VIDEO_BYTES / 1024 / 1024} MB sınırını aşıyor (${bytesToText(file.size)})`
            : `${MAX_BYTES / 1024 / 1024} MB sınırını aşıyor (${bytesToText(file.size)})`,
        });
        failed++;
        continue;
      }

      patch(key, { state: "yukleniyor", progress: 35 });

      const fd = new FormData();
      fd.set("file", file);

      try {
        const result = await uploadMediaAction({ status: "idle" }, fd);

        if (result.status === "success") {
          patch(key, {
            state: "tamam",
            progress: 100,
            note: result.duplicate ? "Zaten kütüphanede" : result.message,
          });
          ok++;
        } else {
          patch(key, {
            state: "hata",
            progress: 100,
            note: result.status === "error" ? result.message : "Yüklenemedi.",
          });
          failed++;
        }
      } catch {
        // Ag hatasi veya sunucu cevap vermedi.
        patch(key, {
          state: "hata",
          progress: 100,
          note: "Bağlantı hatası. Tekrar deneyin.",
        });
        failed++;
      }
    }

    setBusy(false);

    // Dosya secicisini sifirla: ayni dosya tekrar secilmek
    // istendiginde "change" olayi yeniden tetiklensin.
    if (inputRef.current) inputRef.current.value = "";

    if (ok > 0) {
      toast(`${ok} dosya yüklendi.`, "ok");
      // Galeriyi tazele — yeni gorseller listede gorunsun.
      startTransition(() => router.refresh());
    }
    if (failed > 0) {
      toast(`${failed} dosya yüklenemedi.`, "err");
    }
  }

  return (
    <div className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Görsel / video yükle</h2>
        <span className="hint">
          PNG · JPG · GIF · WebP (2 MB) · MP4 · WebM (10 MB)
        </span>
      </div>

      <div className="panel-body flex flex-col gap-3">
        <div
          className="dropzone"
          data-over={over || undefined}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            void upload([...e.dataTransfer.files]);
          }}
        >
          <span className="dropzone-icon" aria-hidden="true">
            ☁
          </span>

          {/*
            Gizli input + <label> deseni: tarayicinin varsayilan
            "Dosya Seç / Seçili dosya yok" gorunumu panelin
            tasarimiyla uyumsuz ve bicimlendirilemiyor.
            sr-only input klavye ve ekran okuyucu icin ERISILEBILIR
            kalir; label onu tetikler.
          */}
          <input
            ref={inputRef}
            id="medya-dosya"
            type="file"
            className="sr-only"
            accept={ACCEPT}
            multiple
            disabled={busy}
            onChange={(e) => void upload([...(e.target.files ?? [])])}
          />

          <label
            htmlFor="medya-dosya"
            className="btn btn--gold btn--sm"
            aria-disabled={busy}
            style={busy ? { opacity: 0.4, pointerEvents: "none" } : undefined}
          >
            {busy ? "Yükleniyor…" : "Dosya seç"}
          </label>

          <p className="hint" style={{ margin: 0 }}>
            Dosyaları buraya sürükleyebilir veya birden fazla dosya
            seçebilirsiniz.
            <br />
            Yüklenen görseller otomatik olarak WebP&apos;ye çevrilir. Videolar
            olduğu gibi saklanır.
          </p>
        </div>

        {rows.length > 0 && (
          <div>
            {rows.map((r) => (
              <div key={r.key} className="upload-row">
                <div className="min-w-0">
                  <div className="upload-name">{r.name}</div>

                  {r.state !== "hata" && (
                    <div
                      className="bar"
                      role="progressbar"
                      aria-valuenow={r.progress}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${r.name} yükleme durumu`}
                    >
                      <i style={{ width: `${r.progress}%` }} />
                    </div>
                  )}

                  {r.note && (
                    <div
                      className="text-[0.6875rem]"
                      style={{
                        marginTop: "0.25rem",
                        color:
                          r.state === "hata" ? "var(--color-danger)" : "var(--color-faint)",
                      }}
                    >
                      {r.note}
                    </div>
                  )}
                </div>

                <span
                  className={`badge ${
                    r.state === "tamam"
                      ? "badge--ok"
                      : r.state === "hata"
                        ? "badge--danger"
                        : "badge--muted"
                  }`}
                >
                  {r.state === "tamam"
                    ? "✓ Tamamlandı"
                    : r.state === "hata"
                      ? "✕ Başarısız"
                      : r.state === "yukleniyor"
                        ? "Yükleniyor…"
                        : "Bekliyor"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
