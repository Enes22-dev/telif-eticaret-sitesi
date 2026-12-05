"use client";

import { useState, useActionState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createPageAction, type PageFormState } from "./page-actions";
import { ImageUrlField } from "@/components/image-url-field";

// ============================================================
//  YENI SAYFA FORMU
//
//  "Sayfa" = ana sayfadaki bir kart + onun kendi koleksiyon
//  sayfasi. Veritabaninda Collection kaydi olarak tutulur
//  ama arayuzde musterinin diliyle konusuluyor.
//
//  GORSEL BOYUTU bilincli olarak belirtiliyor: yonetici
//  rastgele boyutta gorsel yuklerse kartlar bozuk gorunur.
//  600×800 (3:4 dikey), kartin ekrandaki maksimum
//  genisliginin yaklasik 1.5 kati — retina ekranlarda net,
//  dosya boyutu makul.
// ============================================================

const initial: PageFormState = { status: "idle" };

const RECOMMENDED_SIZE = "600 × 800 px";

export function PageForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const [state, formAction, pending] = useActionState(
    createPageAction,
    initial,
  );

  if (state.status === "success") {
    // Basari sonrasi listeyi tazele ve formu kapat.
    router.refresh();
  }

  const fe = state.status === "error" ? state.fieldErrors : undefined;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn--gold"
      >
        Yeni sayfa ekle
      </button>
    );
  }

  return (
    <form action={formAction} className="panel">
      <div className="panel-head">
        <h2 className="panel-title">Yeni sayfa</h2>
      </div>

      <div className="panel-body flex flex-col gap-4">
        {state.status === "success" && (
          <div className="notice notice--success">{state.message}</div>
        )}
        {state.status === "error" && (
          <div className="notice notice--error">{state.message}</div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="field">
            <label className="label" htmlFor="page-name">
              Sayfa adı *
            </label>
            <input
              id="page-name"
              name="name"
              className="input"
              placeholder="demo-sade"
              maxLength={60}
              required
              aria-invalid={Boolean(fe?.name)}
            />
            <span className="hint">
              Kartın üstünde büyük harflerle görünecek isim.
            </span>
            {fe?.name && <span className="error">{fe.name[0]}</span>}
          </div>

          <div className="field">
            <label className="label" htmlFor="page-slug">
              Adres (slug)
            </label>
            <input
              id="page-slug"
              name="slug"
              className="input mono"
              placeholder="otomatik üretilir"
              maxLength={60}
            />
            <span className="hint">
              Boş bırakılırsa addan üretilir. Örn: /koleksiyon/demo-sade
            </span>
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="page-description">
            Açıklama
          </label>
          <input
            id="page-description"
            name="description"
            className="input"
            placeholder="Restoran & Kafe Sarf Malzemeleri"
            maxLength={150}
            aria-invalid={Boolean(fe?.description)}
          />
          <span className="hint">
            Kartta, isim altında küçük yazıyla görünür.
          </span>
          {fe?.description && (
            <span className="error">{fe.description[0]}</span>
          )}
        </div>

        {/* ================================================
            KART GORSELI
            ================================================ */}
        <div
          className="rounded border p-3.5"
          style={{ borderColor: "var(--color-line)" }}
        >
          <div className="field">
            <ImageUrlField
              name="cardImageUrl"
              label="Kart görseli"
              defaultValue={null}
              required
              hint="Medya sayfasından yükleyip URL butonuyla adresi kopyalayın."
            />
            {fe?.cardImageUrl && (
              <span className="error">{fe.cardImageUrl[0]}</span>
            )}
          </div>

          <div
            className="mt-3 rounded p-2.5 text-[0.6875rem] leading-relaxed"
            style={{
              background: "var(--color-raised)",
              color: "var(--color-dim)",
            }}
          >
            <strong style={{ color: "var(--color-text)" }}>
              Görsel gereksinimleri
            </strong>
            <ul className="mt-1.5 flex flex-col gap-1 pl-4">
              <li>
                Format: <strong>.webp</strong> — Sistem → Görsel Dönüştürücü
                ile çevirebilirsiniz.
              </li>
              <li>
                Önerilen boyut: <strong>{RECOMMENDED_SIZE}</strong> (dikey,
                3:4 oran)
              </li>
              <li>
                Görseli <strong>Medya</strong> sayfasından yükleyip{" "}
                <strong>URL</strong> butonuyla adresini kopyalayın, buraya
                yapıştırın.
              </li>
            </ul>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="field">
            <label className="label" htmlFor="page-href">
              Özel bağlantı
            </label>
            <input
              id="page-href"
              name="customHref"
              className="input mono"
              placeholder="boş bırakın"
              maxLength={200}
              aria-invalid={Boolean(fe?.customHref)}
            />
            <span className="hint">
              Boş bırakılırsa /koleksiyon/[slug] kullanılır. Atölye gibi özel
              sayfalar için doldurun.
            </span>
            {fe?.customHref && (
              <span className="error">{fe.customHref[0]}</span>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor="page-order">
              Ana sayfa sırası
            </label>
            <input
              id="page-order"
              name="homeOrder"
              type="number"
              min={0}
              max={99}
              defaultValue={0}
              className="input mono"
              style={{ width: "6rem" }}
            />
            <span className="hint">Küçük sayı önce gösterilir.</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-4">
          <label className="check">
            <input
              type="checkbox"
              name="showOnHome"
              className="checkbox"
              defaultChecked
            />
            Ana sayfada kart olarak göster
          </label>

          <label className="check">
            <input
              type="checkbox"
              name="isActive"
              className="checkbox"
              defaultChecked
            />
            Yayında (kapalıysa &quot;Yakında&quot; görünür)
          </label>
        </div>

        <p className="hint">
          Sayfa oluşturulduktan sonra hero slaytlarını ve ürünlerini
          ekleyebilirsiniz.{" "}
          <Link href="/urunler" className="link">
            Ürünler
          </Link>{" "}
          bölümünden ürünleri bu sayfaya bağlayın.
        </p>
      </div>

      <div
        className="flex items-center gap-2 border-t p-3.5"
        style={{ borderColor: "var(--color-line)" }}
      >
        <button type="submit" className="btn btn--gold" disabled={pending}>
          {pending ? "Oluşturuluyor…" : "Sayfayı oluştur"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="btn btn--ghost"
        >
          Vazgeç
        </button>
      </div>
    </form>
  );
}