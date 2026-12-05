"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  toggleHomeCardAction,
  updateHomeCardAction,
  type HomeCardState,
} from "./actions";
import { ImageUrlField } from "@/components/image-url-field";

// ============================================================
//  ANA SAYFA KARTLARI SATIRI (Enes talebi E1 — ac/kapa)
//
//  Kartlar KODDA SABIT DEGIL; yonetici panelden acilip
//  kapanabilir. Kapali kart "Yakinda" gorunur, TIKLANAMAZ
//  (packages/core/src/catalog/home.ts).
//
//  "Hero slaytlari" baglantisi bu koleksiyonun kaydiricisini
//  yonetmeye goturur — kartin kendisi (ana sayfadaki kucuk
//  gorsel) ile hero slaytlari (koleksiyon sayfasindaki
//  buyuk kaydirici) FARKLI seylerdir, karistirilmasin.
//
//  GUvenlik (Madde 2):
//   - toggleHomeCardAction / updateHomeCardAction requireAdmin.
//   - customHref YALNIZCA goreli yol (Madde 28 Open redirect):
//     backend "/..." refine eder, "//" reddedilir.
//   - Mass assignment: yalnizca id/description/homeOrder/
//     showOnHome/customHref forma konur.
//   - Her degisiklik audit log'a yazilir.
// ============================================================

type Card = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  /** Cok dilli aciklama — bkz. actions.ts cardSchema ayni yorum. */
  descriptionRu: string | null;
  descriptionEn: string | null;
  descriptionAr: string | null;
  /** Kartin arka plan gorseli — DB'de cardImageUrl. */
  imageUrl: string | null;
  customHref: string | null;
  isActive: boolean;
  showOnHome: boolean;
  homeOrder: number;
  productCount: number;
};

export function HomeCardRow({ card }: { card: Card }) {
  const router = useRouter();

    // Ana sayfada gorunurluk — form alani olarak yonetilir.
  const [showOnHome, setShowOnHome] = useState(card.showOnHome);

  const [, toggleAction, togglePending] = useActionState<
    HomeCardState,
    FormData
  >(toggleHomeCardAction, { status: "idle" });

  const [formState, formAction, formPending] = useActionState<
    HomeCardState,
    FormData
  >(updateHomeCardAction, { status: "idle" });

  return (
    <div className="panel">
      <div className="panel-body flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        {/* GORSEL */}
        <div className="h-16 w-16 flex-none overflow-hidden rounded" style={{ background: "var(--color-raised)" }}>
          {card.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={card.imageUrl} alt={card.name} className="h-full w-full object-cover" />
          )}
        </div>

        {/* BILGI + FORM */}
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm" style={{ color: "var(--color-text)" }}>
              {card.name}
            </span>
            <span className="badge badge--muted">{card.productCount} ürün</span>
            {!card.isActive && (
              <span className="badge badge--warn">Kapalı (Yakında)</span>
            )}
          </div>

          <form action={formAction} className="mt-2 grid gap-2 sm:grid-cols-2">
            <input type="hidden" name="id" value={card.id} />
            <div className="field">
              <label className="label" htmlFor={`desc-${card.id}`}>
                Açıklama
              </label>
              <input
                id={`desc-${card.id}`}
                name="description"
                className="input"
                defaultValue={card.description ?? ""}
                maxLength={200}
              />
            </div>

            {/*
              COK DILLI ACIKLAMA — Rusca/Ingilizce/Arapca.
              Panel TURKCE kalir (Enes talebi); bunlar musteri
              tarafinda gosterilecek metinler, girisi burada.
            */}
            <div className="field">
              <label className="label" htmlFor={`desc-ru-${card.id}`}>
                Açıklama (Rusça)
              </label>
              <input
                id={`desc-ru-${card.id}`}
                name="descriptionRu"
                className="input"
                defaultValue={card.descriptionRu ?? ""}
                maxLength={200}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor={`desc-en-${card.id}`}>
                Açıklama (İngilizce)
              </label>
              <input
                id={`desc-en-${card.id}`}
                name="descriptionEn"
                className="input"
                defaultValue={card.descriptionEn ?? ""}
                maxLength={200}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor={`desc-ar-${card.id}`}>
                Açıklama (Arapça)
              </label>
              <input
                id={`desc-ar-${card.id}`}
                name="descriptionAr"
                className="input"
                dir="rtl"
                defaultValue={card.descriptionAr ?? ""}
                maxLength={200}
              />
            </div>

            <div className="field">
              <label className="label" htmlFor={`href-${card.id}`}>
                Özel link (/iletisim)
              </label>
              <input
                id={`href-${card.id}`}
                name="customHref"
                className="input mono"
                defaultValue={card.customHref ?? ""}
                placeholder="/koleksiyon/{slug}"
                maxLength={200}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor={`order-${card.id}`}>
                Sıra
              </label>
              <input
                id={`order-${card.id}`}
                name="homeOrder"
                type="number"
                min={0}
                max={99}
                defaultValue={card.homeOrder}
                className="input mono"
                style={{ width: "5rem" }}
              />
            </div>

            <div className="field sm:col-span-2">
              <ImageUrlField
                name="cardImageUrl"
                label="Kart görseli"
                defaultValue={card.imageUrl}
                hint="Medya sayfasından yükleyip URL butonuyla adresi kopyalayın."
              />
            </div>

            {/*
              ANA SAYFADA GOSTER

              Bu alan formda YOKTU ama updateHomeCardAction onu
              okuyordu: alan gonderilmeyince "off" sayiliyor ve
              her kaydetme, karti ana sayfadan SESSIZCE
              kaldiriyordu. Yonetici aciklamayi degistiriyor,
              kart ana sayfadan kayboluyordu.

              Checkbox isaretli degilse FormData'ya hic girmez;
              gizli alan "gonderilmedi = false" ile "alan yok"
              durumlarini ayirt ettiriyor.
            */}
            <input
              type="hidden"
              name="showOnHome"
              value={showOnHome ? "on" : "off"}
            />

            <label className="check sm:col-span-2">
              <input
                type="checkbox"
                className="checkbox"
                checked={showOnHome}
                onChange={(e) => setShowOnHome(e.target.checked)}
              />
              Ana sayfada kart olarak göster
            </label>
            <div className="flex items-end gap-2">
              <button type="submit" className="btn btn--ghost btn--sm" disabled={formPending}>
                {formPending ? "…" : "Kaydet"}
              </button>
            </div>
          </form>

          {formState.status === "success" && (
            <p className="notice notice--success" style={{ marginTop: "0.5rem" }}>
              {formState.message}
            </p>
          )}
          {formState.status === "error" && (
            <p className="notice notice--error" style={{ marginTop: "0.5rem" }}>
              {formState.message}
            </p>
          )}

          {/*
            HERO SLAYTLARI

            Kartin kendisinden (ana sayfadaki kucuk gorsel)
            AYRI bir sey: koleksiyonun kendi sayfasindaki
            buyuk kaydiriciyi yonetir.
          */}
          <div
            className="mt-3 flex items-center justify-between rounded-[3px] border px-3 py-2"
            style={{ borderColor: "var(--color-line)" }}
          >
            <span className="text-[0.6875rem]" style={{ color: "var(--color-dim)" }}>
              Koleksiyon sayfasındaki büyük kaydırıcı
            </span>
            <Link
              href={`/koleksiyonlar/${card.id}/slaytlar`}
              className="btn btn--ghost btn--sm"
            >
              Hero slaytları
            </Link>
          </div>
        </div>

        {/* ==================================================
            SAYFA ACIK MI?

            Buton isActive alanini degistirir. ONCEKI HALI
            ETIKETI showOnHome'DAN OKUYORDU — iki farkli alan.
            Sonucu: butona basiliyor, isActive degisiyor, ama
            yazi hep "Kapalı" kaliyordu. Sayfa bir kez
            kapatilinca bir daha acilamiyor gorunuyordu.

            Iki kavram ayri:
              isActive   → sayfa acik mi (kapaliysa "Yakında")
              showOnHome → kart ana sayfada listelensin mi
                           (yukaridaki formda)
            ================================================== */}
        <div className="flex flex-col items-end gap-1">
          <form
            action={toggleAction}
            onSubmit={() => setTimeout(() => router.refresh(), 400)}
          >
            <input type="hidden" name="id" value={card.id} />
            <button
              type="submit"
              className="btn btn--sm"
              disabled={togglePending}
              title={
                card.isActive
                  ? "Sayfayı kapat — ana sayfada 'Yakında' görünür"
                  : "Sayfayı aç — müşteri girebilir"
              }
              style={{
                background: card.isActive ? "var(--color-ok)" : "transparent",
                color: card.isActive ? "#fff" : "var(--color-dim)",
                borderColor: card.isActive
                  ? "var(--color-ok)"
                  : "var(--color-line)",
              }}
            >
              {togglePending ? "…" : card.isActive ? "Açık" : "Kapalı"}
            </button>
          </form>
          <span className="text-[0.625rem]" style={{ color: "var(--color-faint)" }}>
            {card.isActive ? "Müşteri girebilir" : "Yakında olarak görünür"}
          </span>
        </div>
      </div>
    </div>
  );
}