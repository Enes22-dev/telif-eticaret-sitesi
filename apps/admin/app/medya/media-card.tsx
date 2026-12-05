"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteMediaAction, findMediaUsage } from "./actions";
import { useToast } from "@/components/toast";
import { ConfirmAction } from "@/components/confirm-action";

// ============================================================
//  MEDYA KARTI — dokuman 20 / 21 / 22
//
//  Uzerine gelindiginde iki islem cikar: URL kopyala ve sil.
//
//  URL FRONTEND TARAFINDA URETILMEZ. Veritabanindaki gercek
//  publicUrl alani kullanilir. Adresi "taban adres + dosya
//  adi" diye birlestirmek, depolama surucusu degistiginde
//  (supabase → local → R2) sessizce yanlis adres uretir.
// ============================================================

export type MediaItem = {
  id: string;
  originalName: string;
  publicUrl: string;
  mimeType: string;
  width: number | null;
  height: number | null;
  originalSize: number;
  optimizedSize: number;
};

function bytesToText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export function MediaCard({
  item,
  /** Secici kipinde: karta tiklaninca URL geri verilir, silme butonu cikmaz. */
  onPick,
  picked = false,
}: {
  item: MediaItem;
  onPick?: (url: string) => void;
  picked?: boolean;
}) {
  const [broken, setBroken] = useState(false);
  const [usage, setUsage] = useState<string | undefined>();
  const [, startTransition] = useTransition();

  const router = useRouter();
  const { toast } = useToast();

  async function copy() {
    try {
      await navigator.clipboard.writeText(item.publicUrl);
      toast("URL kopyalandı.", "ok");
    } catch {
      // Clipboard API https disi baglamda ve bazi tarayicilarda
      // izin ister. Reddedilirse kullanici adressiz kalmasin:
      // secim yoluyla elle kopyalayabilecegi bir uyari veriyoruz.
      toast("Kopyalanamadı. URL'yi elle seçip kopyalayın.", "err");
    }
  }

  const pickable = typeof onPick === "function";
  const isVideo = item.mimeType.startsWith("video/");

  return (
    <div
      className={`media-card${pickable ? " media-card--pickable" : ""}${
        picked ? " media-card--picked" : ""
      }`}
    >
      <div className="media-card__frame">
        {broken ? (
          <div
            className="flex h-full w-full items-center justify-center text-center"
            style={{ color: "var(--color-faint)", fontSize: "0.625rem" }}
          >
            {isVideo ? "Video" : "Görsel"}
            <br />
            yüklenemedi
          </div>
        ) : isVideo ? (
          // Video sessiz onizlenir; tiklama/URL kopyalama gorsellerle aynidir.
          <video
            src={item.publicUrl}
            muted
            playsInline
            preload="metadata"
            onError={() => setBroken(true)}
          />
        ) : (
          /*
            next/image KULLANILMIYOR: medya kutuphanesindeki
            gorseller calisma zamaninda eklenen, host'u ortam
            degiskeninden gelen adreslerdir. next.config'e
            statik remotePatterns yazmak gerekirdi ve depolama
            surucusu degistiginde sessizce kirilirdi.
            Bunlar zaten optimize edilmis WebP dosyalari.
          */
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={item.publicUrl}
            alt={item.originalName}
            loading="lazy"
            decoding="async"
            onError={() => setBroken(true)}
          />
        )}

        {/* Secici kipinde tum kart bir butondur. */}
        {pickable && (
          <button
            type="button"
            className="sr-only"
            onClick={() => onPick?.(item.publicUrl)}
          >
            {item.originalName} görselini seç
          </button>
        )}

        <div
          className="media-card__overlay"
          onClick={pickable ? () => onPick?.(item.publicUrl) : undefined}
        >
          {pickable ? (
            <button
              type="button"
              className="btn btn--gold btn--sm"
              onClick={() => onPick?.(item.publicUrl)}
            >
              {picked ? "Seçili" : "Seç"}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={copy}
              >
                URL
              </button>

              <ConfirmAction
                action={deleteMediaAction}
                fields={{ id: item.id }}
                title="Görseli sil"
                message={`"${item.originalName}" görselini silmek istediğinize emin misiniz? Bu işlem geri alınamaz.`}
                warning={usage}
                triggerLabel="Sil"
                confirmLabel="Sil"
                pendingLabel="Siliniyor…"
                // Onay penceresi acilmadan ONCE kullanimi sor:
                // kullanici "3 üründe kullanılıyor" uyarisini
                // silme kararini vermeden gormeli.
                onBeforeOpen={async () => {
                  const found = await findMediaUsage(item.id);
                  const archivedHint = found.hasArchivedProduct
                    ? " Arşivlenmiş bir ürün, Ürünler sayfasında 'Arşivlenenler dahil' kutusu işaretlenmeden listelenmez."
                    : "";
                  setUsage(
                    found.total > 0
                      ? `Bu görsel ${found.total} yerde kullanılıyor: ${found.places
                          .slice(0, 3)
                          .join(", ")}. Silinemez — önce oralardaki görseli değiştirin.${archivedHint}`
                      : undefined,
                  );
                }}
                onDone={() => startTransition(() => router.refresh())}
              />
            </>
          )}
        </div>
      </div>

      <div className="media-card__meta">
        <div className="media-card__name" title={item.originalName}>
          {item.originalName}
        </div>
        <div className="media-card__size">
          {item.width && item.height ? `${item.width}×${item.height} · ` : ""}
          {bytesToText(item.optimizedSize)}
        </div>
      </div>
    </div>
  );
}
