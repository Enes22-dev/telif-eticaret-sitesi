"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ActivePopup } from "@telif-eticaret/core";

// ============================================================
//  TANITIM PENCERESI
//
//  BIR KEZ KAPATILINCA BIR DAHA GOSTERILMEZ. Ziyaretci
//  pencereyi kapattigi an localStorage'a islenir; sekme veya
//  tarayici kapansa, ertesi gun gelinse bile kalir.
//
//  Anahtar popup.id iceriyor: yonetici YENI bir pencere
//  olusturunca (yeni id) daha once kapatmis olanlar da onu
//  yeniden gorur. Ayni pencere duzenlenirse id degismez ve
//  kapatmis olan tekrar gormez.
//
//  VIDEO ON-YUKLEME: pencere delaySeconds sonra acilir. O
//  bekleme suresince video arka planda (gizli, sessiz)
//  indirilir; pencere acildiginda musteri beklemez, video
//  aninda oynar. Tarayici videoyu zaten parca parca akitir
//  (route'ta 206 Range destegi) — hicbir zaman "once tumunu
//  indir sonra oynat" olmaz.
//
//  ERISILEBILIRLIK — apps/web/components/ui/confirm-dialog.tsx
//  ile ayni desen:
//   - Esc ile kapanir
//   - Disina tiklaninca kapanir
//   - Acilinca kapatma butonuna odaklanir (yanlislikla
//     medyaya/linke tiklanmasin)
//   - role="dialog" + aria-modal ile ekran okuyuculara bildirilir
//   - Arka plan kaydirmasi acikken kilitlenir
// ============================================================

const STORAGE_KEY = "telif-eticaret_popup_seen";

export function PopupDialog({
  popup,
  closeLabel = "Pencereyi kapat",
}: {
  popup: ActivePopup;
  /** Sunucudan sozlukle gelir (istemci bileseni sozluk yuklemez). */
  closeLabel?: string;
}) {
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const isVideo = popup.mediaType === "VIDEO";

  const close = useCallback(() => {
    setClosing(true);
    // Kapanma animasyonu bitince DOM'dan kaldir.
    setTimeout(() => setVisible(false), 200);

    // BIR DAHA GOSTERME. Ziyaretci pencereyi kapatti (X, Esc,
    // disina tiklama, buton veya otomatik kapanma) — bu id'yi
    // kalici olarak isaretle.
    try {
      localStorage.setItem(`${STORAGE_KEY}_${popup.id}`, "1");
    } catch {
      // localStorage erisilemezse (gizli mod kisitlamasi)
      // sessizce gec — en kotu ihtimalle ziyaretci pencereyi
      // bir sonraki ziyarette tekrar gorur.
    }
  }, [popup.id]);

  // --- ACILMA + VIDEO ON-YUKLEME ---
  useEffect(() => {
    // Ziyaretci bu pencereyi daha once kapatti mi?
    try {
      if (localStorage.getItem(`${STORAGE_KEY}_${popup.id}`)) return;
    } catch {
      // localStorage erisilemezse (gizli mod kisitlamasi)
      // popup yine de gosterilir — islev kaybolmasin.
    }

    // VIDEO ON-YUKLEME. Gecikme suresince videoyu arka planda
    // indir. DOM'a bagli olmayan bir video elementi kullaniyoruz
    // — gorunmez, sessiz, layout'a dokunmaz. HTTP yaniti
    // "immutable" cache'lendigi icin pencere acildiginda asil
    // <video> baytlari diskten alir ve beklemeden oynar.
    let preload: HTMLVideoElement | null = null;
    if (isVideo && typeof document !== "undefined") {
      preload = document.createElement("video");
      preload.preload = "auto";
      preload.muted = true;
      preload.src = popup.mediaUrl;
      preload.load();
    }

    const timer = setTimeout(() => {
      setVisible(true);
    }, popup.delaySeconds * 1000);

    return () => {
      clearTimeout(timer);
      if (preload) {
        // Yarim kalan indirmeyi birak (cache'e giren kisim kalir).
        preload.removeAttribute("src");
        preload.load();
        preload = null;
      }
    };
  }, [popup.id, popup.delaySeconds, popup.mediaUrl, isVideo]);

  // --- OTOMATIK KAPANMA ---
  useEffect(() => {
    if (!visible || popup.autoCloseSeconds <= 0) return;

    const timer = setTimeout(close, popup.autoCloseSeconds * 1000);
    return () => clearTimeout(timer);
  }, [visible, popup.autoCloseSeconds, close]);

  // --- ESC ILE KAPATMA + ODAK + ARKA PLAN KILIDI ---
  useEffect(() => {
    if (!visible) return;

    closeButtonRef.current?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") close();
    }

    document.addEventListener("keydown", onKeyDown);

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [visible, close]);

  if (!visible) return null;

  const media = isVideo ? (
    <video
      src={popup.mediaUrl}
      className="h-full w-full object-cover"
      // Ses kapali + dongu: tanitim gorseli gibi davranir.
      // Otomatik oynatma yalnizca sessizken calisir.
      // preload=auto: gecikme suresince on-yuklendi, burada
      // cache'ten gelir.
      preload="auto"
      autoPlay
      muted
      loop
      playsInline
      aria-hidden="true"
    />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={popup.mediaUrl}
      alt={popup.title}
      className="h-full w-full object-cover"
    />
  );

  return (
    <div
      className="popup-overlay fixed inset-0 z-100 flex items-center justify-center p-4"
      style={{
        background: "rgba(10,9,8,0.82)",
        opacity: closing ? 0 : 1,
        transition: "opacity 200ms ease",
      }}
      onClick={close}
      role="presentation"
    >
      <div
        className="popup-card relative w-full max-w-128 overflow-hidden rounded-md"
        style={{
          background: "var(--color-coal, #14120f)",
          border: "1px solid rgba(201,162,39,0.32)",
          boxShadow: "0 32px 64px -24px rgba(0,0,0,0.9)",
          transform: closing ? "scale(0.96)" : "scale(1)",
          transition: "transform 200ms ease",
        }}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="popup-title"
      >
        {/* KAPATMA — sag ust */}
        <button
          ref={closeButtonRef}
          type="button"
          onClick={close}
          className="absolute end-2.5 top-2.5 z-10 flex h-9 w-9 items-center justify-center rounded-full border-0"
          style={{
            background: "rgba(10,9,8,0.65)",
            color: "#f2ede4",
            cursor: "pointer",
            backdropFilter: "blur(6px)",
          }}
          aria-label={closeLabel}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>

        {/* MEDYA — tiklaninca linkUrl'e gider */}
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          {popup.linkUrl ? (
            <Link
              href={popup.linkUrl}
              className="block h-full w-full"
              onClick={close}
            >
              {media}
            </Link>
          ) : (
            media
          )}
        </div>

        {/* METIN + BUTON */}
        <div className="p-5">
          <h2
            id="popup-title"
            className="font-display"
            style={{
              fontSize: "1.25rem",
              fontWeight: 400,
              letterSpacing: "0.04em",
              color: "var(--color-bone, #f2ede4)",
            }}
          >
            {popup.title}
          </h2>

          {popup.description && (
            <p
              className="mt-2 text-sm leading-relaxed"
              style={{ color: "var(--color-smoke, #a9a29a)" }}
            >
              {popup.description}
            </p>
          )}

          {popup.buttonLabel && popup.buttonUrl && (
            <Link
              href={popup.buttonUrl}
              className="btn btn--gold mt-5 w-full"
              onClick={close}
            >
              {popup.buttonLabel}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
