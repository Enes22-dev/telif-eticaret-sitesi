"use client";

import { useState, useTransition } from "react";
import {
  createSlideAction,
  updateSlideAction,
  deleteSlideAction,
  reorderSlidesAction,
  type SlideState,
} from "./slide-actions";
import { ImageUrlField } from "@/components/image-url-field";

// ============================================================
//  SLAYT YONETIMI
//
//  Her koleksiyonun hero'sundaki slaytlari (gorsel, baslik,
//  buton) burada yonetiyoruz. Musteri tarafi CollectionSlide
//  tablosunu zaten okuyor; burasi o tabloya yazan arayuz.
// ============================================================

type Slide = {
  id: string;
  title: string;
  tagline: string | null;
  description: string | null;
  imageUrl: string;
  ctaLabel: string | null;
  ctaHref: string | null;
  sortOrder: number;
  isActive: boolean;
  titleEn: string | null;
  taglineEn: string | null;
  descriptionEn: string | null;
  ctaLabelEn: string | null;
  titleRu: string | null;
  taglineRu: string | null;
  descriptionRu: string | null;
  ctaLabelRu: string | null;
  titleAr: string | null;
  taglineAr: string | null;
  descriptionAr: string | null;
  ctaLabelAr: string | null;
};

const MAX_SLIDES = 8;

export function SlideManager({
  collectionId,
  collectionName,
  initialSlides,
}: {
  collectionId: string;
  collectionName: string;
  initialSlides: Slide[];
}) {
  const [slides, setSlides] = useState(initialSlides);
  const [editing, setEditing] = useState<Slide | null>(null);
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<{ tone: "ok" | "err"; text: string } | null>(null);

  function refresh() {
    // Sunucu action'lari revalidatePath yapiyor; burada
    // yalnizca yerel listeyi guncelliyoruz, tam sayfa
    // yenilemesi gerekmiyor. Basit yaklasim: sayfayi
    // yeniden yukle degil, formdan donen veriyle state'i
    // guncelleriz — ama en guvenilir yol window reload'dur.
    window.location.reload();
  }

  function remove(id: string) {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", id);
      const result = await deleteSlideAction({ status: "idle" }, fd);
      setConfirmDelete(null);

      if (result.status === "success") {
        setSlides((s) => s.filter((x) => x.id !== id));
        setNotice({ tone: "ok", text: result.message });
      } else if (result.status === "error") {
        setNotice({ tone: "err", text: result.message });
      }
    });
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= slides.length) return;

    const next = [...slides];
    [next[index], next[target]] = [next[target], next[index]];
    setSlides(next);

    startTransition(async () => {
      const fd = new FormData();
      fd.set("collectionId", collectionId);
      fd.set("order", JSON.stringify(next.map((s) => s.id)));
      await reorderSlidesAction(fd);
    });
  }

  if (creating || editing) {
    return (
      <SlideForm
        collectionId={collectionId}
        slide={editing}
        onDone={() => {
          setCreating(false);
          setEditing(null);
          refresh();
        }}
        onCancel={() => {
          setCreating(false);
          setEditing(null);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <p className="text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
          {collectionName} · {slides.length} / {MAX_SLIDES} slayt
        </p>

        {slides.length < MAX_SLIDES && (
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="btn btn--gold"
          >
            Yeni slayt
          </button>
        )}
      </div>

      {notice && (
        <div className={`notice notice--${notice.tone === "ok" ? "success" : "error"}`}>
          {notice.text}
        </div>
      )}

      {slides.length === 0 ? (
        <div className="panel">
          <p className="empty">
            Bu koleksiyonda henüz slayt yok. Hero alanında koleksiyonun kendi
            açıklaması gösteriliyor.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {slides.map((slide, index) => (
            <article key={slide.id} className="panel">
              <div className="flex gap-3 p-3.5">
                <div
                  className="h-16 w-24 flex-none overflow-hidden rounded-[3px]"
                  style={{ background: "var(--color-ink)" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={slide.imageUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm" style={{ color: "var(--color-text)" }}>
                        {slide.title}
                      </p>
                      {slide.tagline && (
                        <p className="truncate text-[0.6875rem]" style={{ color: "var(--color-dim)" }}>
                          {slide.tagline}
                        </p>
                      )}
                    </div>

                    <span className={`badge ${slide.isActive ? "badge--ok" : "badge--muted"}`}>
                      <span className="dot" aria-hidden="true" />
                      {slide.isActive ? "Aktif" : "Pasif"}
                    </span>
                  </div>

                  {slide.ctaLabel && (
                    <p className="mt-1.5 text-[0.6875rem]" style={{ color: "var(--color-faint)" }}>
                      Buton: {slide.ctaLabel} → {slide.ctaHref || "—"}
                    </p>
                  )}
                </div>
              </div>

              {confirmDelete === slide.id ? (
                <div
                  className="flex items-center justify-between gap-3 px-3.5 pb-3.5"
                >
                  <p className="text-[0.6875rem]" style={{ color: "var(--color-danger)" }}>
                    Bu slaytı silmek istediğinize emin misiniz?
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => remove(slide.id)}
                      disabled={pending}
                      className="btn btn--danger btn--sm"
                    >
                      Evet, sil
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(null)}
                      className="btn btn--ghost btn--sm"
                    >
                      Vazgeç
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  className="flex items-center gap-1.5 border-t px-3.5 py-2.5"
                  style={{ borderColor: "var(--color-line)" }}
                >
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0 || pending}
                    className="btn btn--ghost btn--sm"
                    aria-label="Yukarı taşı"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === slides.length - 1 || pending}
                    className="btn btn--ghost btn--sm"
                    aria-label="Aşağı taşı"
                  >
                    ↓
                  </button>

                  <span className="flex-1" />

                  <button
                    type="button"
                    onClick={() => setEditing(slide)}
                    className="btn btn--ghost btn--sm"
                  >
                    Düzenle
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(slide.id)}
                    className="link"
                  >
                    Sil
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
//  SLAYT FORMU
// ============================================================

function SlideForm({
  collectionId,
  slide,
  onDone,
  onCancel,
}: {
  collectionId: string;
  slide: Slide | null;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [state, setState] = useState<SlideState>({ status: "idle" });
  const [pending, startTransition] = useTransition();

  function submit(formData: FormData) {
    startTransition(async () => {
      const action = slide ? updateSlideAction : createSlideAction;
      const result = await action(state, formData);
      setState(result);
      if (result.status === "success") onDone();
    });
  }

  const fe = state.status === "error" ? state.fieldErrors : undefined;

  return (
    <form action={submit} className="panel">
      <div className="panel-head">
        <h2 className="panel-title">{slide ? "Slaytı düzenle" : "Yeni slayt"}</h2>
      </div>

      <div className="panel-body flex flex-col gap-3">
        <input type="hidden" name="collectionId" value={collectionId} />
        {slide && <input type="hidden" name="id" value={slide.id} />}

        {state.status === "error" && (
          <div className="notice notice--error">{state.message}</div>
        )}

        <div className="field">
          <label className="label" htmlFor="title">
            Başlık *
          </label>
          <input
            id="title"
            name="title"
            className="input"
            defaultValue={slide?.title ?? ""}
            required
            maxLength={100}
          />
          {fe?.title && <span className="error">{fe.title[0]}</span>}
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="field">
            <label className="label" htmlFor="tagline">
              Slogan
            </label>
            <input
              id="tagline"
              name="tagline"
              className="input"
              defaultValue={slide?.tagline ?? ""}
              maxLength={150}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="ctaLabel">
              Buton metni
            </label>
            <input
              id="ctaLabel"
              name="ctaLabel"
              className="input"
              defaultValue={slide?.ctaLabel ?? ""}
              placeholder="Keşfet"
              maxLength={40}
            />
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="description">
            Açıklama
          </label>
          <textarea
            id="description"
            name="description"
            className="textarea"
            defaultValue={slide?.description ?? ""}
            maxLength={300}
          />
        </div>

        <div className="field">
          <ImageUrlField
            name="imageUrl"
            label="Slayt görseli"
            defaultValue={slide?.imageUrl ?? ""}
            required
            hint="Medya sayfasından yükleyip URL butonuyla adresi kopyalayın."
          />
          {fe?.imageUrl && <span className="error">{fe.imageUrl[0]}</span>}
        </div>

        <div className="field">
          <label className="label" htmlFor="ctaHref">
            Buton bağlantısı
          </label>
          <input
            id="ctaHref"
            name="ctaHref"
            className="input mono"
            defaultValue={slide?.ctaHref ?? ""}
            placeholder="/koleksiyon/telif-eticaret/urunler"
          />
          <span className="hint">
            Yalnızca &quot;/&quot; ile başlayan site içi yollar kabul edilir. Dış
            bağlantı eklenemez.
          </span>
          {fe?.ctaHref && <span className="error">{fe.ctaHref[0]}</span>}
        </div>

        <details className="panel">
          <summary className="panel-head" style={{ cursor: "pointer" }}>
            <span className="panel-title">Çeviriler (İngilizce / Rusça / Arapça)</span>
          </summary>
          <div className="panel-body flex flex-col gap-4">
            <p className="hint">
              Boş bırakılan alan sitede Türkçe gösterilir. Görsel ve bağlantı tüm
              dillerde ortaktır.
            </p>
            {(
              [
                ["En", "İngilizce", "en"],
                ["Ru", "Rusça", "ru"],
                ["Ar", "Arapça", "ar"],
              ] as const
            ).map(([suffix, label, lang]) => (
              <fieldset key={suffix} className="flex flex-col gap-2" lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
                <legend className="label">{label}</legend>
                <input
                  name={`title${suffix}`}
                  className="input"
                  placeholder="Başlık"
                  aria-label={`Başlık (${label})`}
                  defaultValue={slide?.[`title${suffix}`] ?? ""}
                  maxLength={100}
                />
                <input
                  name={`tagline${suffix}`}
                  className="input"
                  placeholder="Üst yazı"
                  aria-label={`Üst yazı (${label})`}
                  defaultValue={slide?.[`tagline${suffix}`] ?? ""}
                  maxLength={150}
                />
                <textarea
                  name={`description${suffix}`}
                  className="textarea"
                  placeholder="Açıklama"
                  aria-label={`Açıklama (${label})`}
                  defaultValue={slide?.[`description${suffix}`] ?? ""}
                  maxLength={300}
                />
                <input
                  name={`ctaLabel${suffix}`}
                  className="input"
                  placeholder="Buton metni"
                  aria-label={`Buton metni (${label})`}
                  defaultValue={slide?.[`ctaLabel${suffix}`] ?? ""}
                  maxLength={40}
                />
              </fieldset>
            ))}
          </div>
        </details>

        <label className="check">
          <input
            type="checkbox"
            name="isActive"
            className="checkbox"
            defaultChecked={slide?.isActive ?? true}
          />
          Aktif (sitede gösterilsin)
        </label>
      </div>

      <div className="flex items-center gap-2 border-t p-3.5" style={{ borderColor: "var(--color-line)" }}>
        <button type="submit" disabled={pending} className="btn btn--gold">
          {pending ? "Kaydediliyor…" : "Kaydet"}
        </button>
        <button type="button" onClick={onCancel} className="btn btn--ghost">
          Vazgeç
        </button>
      </div>
    </form>
  );
}