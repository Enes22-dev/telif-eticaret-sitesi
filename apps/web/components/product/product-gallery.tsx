"use client";

import { useState } from "react";
import Image from "next/image";
import { useI18n } from "@/i18n/client";

// ============================================================
//  URUN GALERISI
//
//  Ana gorsel + kucuk gorsel seridi. Buyutme: ana gorsele
//  tiklaninca tam ekran katman acilir.
// ============================================================

export function ProductGallery({
  images,
  productName,
}: {
  images: { id: string; url: string; altText: string | null }[];
  productName: string;
}) {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const [zoomed, setZoomed] = useState(false);

  if (images.length === 0) {
    return (
      <div
        className="flex aspect-square items-center justify-center rounded-sm border text-sm"
        style={{
          borderColor: "var(--c-line)",
          background: "var(--c-surface)",
          color: "var(--c-muted)",
        }}
      >
        {t.product.noImage}
      </div>
    );
  }

  const current = images[active];

  return (
    <>
      <div className="flex flex-col gap-3">
        {/* Ana gorsel */}
        <button
          type="button"
          onClick={() => setZoomed(true)}
          className="group relative aspect-square overflow-hidden rounded-sm border p-0"
          style={{
            borderColor: "var(--c-line)",
            background: "var(--c-surface)",
            cursor: "zoom-in",
          }}
          aria-label={t.product.zoomImage}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <Image
            src={current.url}
            alt={current.altText ?? productName}
            fill
            sizes="(max-width: 768px) 100vw, 50vw"
            priority
            className="h-full w-full object-contain transition-transform duration-500 group-hover:scale-105"
          />
        </button>

        {/* Kucuk gorsel seridi — tek gorselde gosterilmez */}
        {images.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {images.map((img, i) => (
              <button
                key={img.id}
                type="button"
                onClick={() => setActive(i)}
                aria-label={t.product.imageN(i + 1)}
                aria-current={i === active}
                className="relative h-16 w-16 flex-none overflow-hidden rounded-[3px] border p-0 sm:h-20 sm:w-20"
                style={{
                  borderColor:
                    i === active ? "var(--c-accent)" : "var(--c-line)",
                  borderWidth: i === active ? "2px" : "1px",
                  background: "var(--c-surface)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <Image
                  src={img.url}
                  alt=""
                  fill
                  sizes="80px"
                  loading="lazy"
                  className="h-full w-full object-contain"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* ----------------------------------------------------
          BUYUTME KATMANI
          ---------------------------------------------------- */}
      {zoomed && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center p-4"
          style={{ background: "rgba(10,9,8,0.92)" }}
          onClick={() => setZoomed(false)}
          role="dialog"
          aria-modal="true"
          aria-label={t.product.zoomedImage(productName)}
        >
          {/*
            z-10: Image altta "fill" ile geliyor; o da bu fixed
            katmanin TAMAMINI kaplayan mutlak konumlu bir <img>
            uretiyor (object-contain gorseli ortaliyor ama <img>
            kutusunun kendisi hala tam ekran). z-index esitken
            sonraki DOM elemani ustte boyaniyor, yani Image bu
            butonun uzerine biniyordu — çarpı GORUNUYOR ama
            tiklamalar altindaki <img>'e gidiyordu, hicbir sey
            olmuyordu. z-10 butonu her zaman en uste sabitler.
          */}
          <button
            type="button"
            onClick={() => setZoomed(false)}
            // hover:scale-125: fare ustune gelince buton buyuyup
            // kucularak "burasi tiklanabilir" diyor — z-10 eklendikten
            // sonra tiklama calisiyordu ama imlec ustune geldiginde
            // hicbir gorsel geri bildirim yoktu. Arka plan rengi
            // hover'da da degisebilsin diye class'a tasindi — inline
            // style, class'in hover varyantindan HER ZAMAN daha
            // ozgul oldugu icin ikisi birlikte kullanilamiyordu.
            className="absolute end-4 top-4 z-10 flex h-11 w-11 items-center justify-center rounded-full border-0 bg-white/[0.14] text-white transition-transform duration-150 ease-out hover:scale-125 hover:bg-white/25 active:scale-95"
            aria-label={t.common.close}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <Image
            src={current.url}
            alt={current.altText ?? productName}
            fill
            sizes="100vw"
            loading="lazy"
            className="max-h-full max-w-full object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}