"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  createCategoryAction,
  updateCategoryAction,
  type CatalogState,
} from "./actions";
import { ImageUrlField } from "@/components/image-url-field";
import { useToast } from "@/components/toast";

// ============================================================
//  KATEGORI FORMU — dokuman 28
//
//  Ekleme ve duzenleme AYNI bilesendir (mode="create" |
//  mode="edit"). Iki ayri form yazmak, alanlardan biri
//  degistiginde birinin guncellenip digerinin unutulmasi
//  demektir; hata bu sekilde uzun sure fark edilmez.
// ============================================================

export type CategoryOption = {
  id: string;
  name: string;
  parentId: string | null;
};

export type CategoryValues = {
  id: string;
  name: string;
  /** Cok dilli ad/aciklama — bkz. "Çeviriler" katlanır paneli asagida. */
  nameRu: string | null;
  nameEn: string | null;
  nameAr: string | null;
  slug: string;
  description: string | null;
  descriptionRu: string | null;
  descriptionEn: string | null;
  descriptionAr: string | null;
  imageUrl: string | null;
  collectionId: string | null;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
};

/** Sayfa secenegi — TELIF_ETICARET, demo-sade, demo-klasik, demo-modern, ATÖLYE… */
export type PageOption = { id: string; name: string };

const EMPTY: CatalogState = { status: "idle" };

export function CategoryForm({
  mode,
  categories,
  pages,
  values,
  onDone,
}: {
  mode: "create" | "edit";
  /** Ust kategori secenekleri. */
  categories: CategoryOption[];
  /** Kategorinin baglanabilecegi sayfalar. */
  pages: PageOption[];
  /** mode="edit" ise mevcut degerler. */
  values?: CategoryValues;
  /** Kaydetme basarili olunca calisir (paneli kapatma vb.). */
  onDone?: () => void;
}) {
  const action = mode === "edit" ? updateCategoryAction : createCategoryAction;
  const [state, formAction, pending] = useActionState(action, EMPTY);

  const router = useRouter();
  const { toast } = useToast();

  // Slug alani bos birakilabilir; sunucu isimden uretir.
  // Kullanici elle yazarsa ona dokunmuyoruz.
  const [name, setName] = useState(values?.name ?? "");

  useEffect(() => {
    if (state.status === "success") {
      toast(state.message, "ok");
      router.refresh();
      onDone?.();
    }
    if (state.status === "error") {
      // Alan bazli hatalar zaten alanlarin altinda gorunuyor;
      // toast yalnizca genel mesaji tasir.
      toast(state.message, "err");
    }
    // state kimligi her gonderimde degisir; bagimliliklar bu kadar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  /**
   * Ust kategori secenekleri.
   *
   * Iki kayit disarida birakilir:
   *   - Kategorinin KENDISI (kendi ustu olamaz)
   *   - Zaten bir ustu olan kategoriler (iki seviye siniri)
   *
   * Sunucu tarafinda dairesel hiyerarsi kontrolu ayrica var;
   * buradaki filtre yalnizca kullaniciya yanlis secenegi
   * hic gostermemek icin.
   */
  const parentOptions = categories.filter(
    (c) => c.id !== values?.id && c.parentId === null,
  );

  return (
    <form action={formAction} className="panel">
      <div className="panel-head">
        <h2 className="panel-title">
          {mode === "edit" ? "Kategoriyi düzenle" : "Yeni kategori"}
        </h2>
      </div>

      <div className="panel-body flex flex-col gap-3.5">
        {mode === "edit" && values && (
          <input type="hidden" name="id" value={values.id} />
        )}

        {/* ==================================================
            SAYFA — en belirleyici alan, en ustte.

            Kategori hangi markanin altinda yasayacagini
            buradan alir. "TELIF_ETICARET / Nargile" ile "demo-sade / Nargile"
            ayri kategorilerdir; sayfa secilmeden kategori
            musteri tarafinda HICBIR YERDE gorunmez.
            ================================================== */}
        <div className="field">
          <label className="label" htmlFor="kat-sayfa">
            Sayfa *
          </label>
          <select
            id="kat-sayfa"
            name="collectionId"
            className="select"
            defaultValue={values?.collectionId ?? ""}
            required
          >
            <option value="">— Sayfa seçin —</option>
            {pages.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <p className="hint">
            Kategori bu sayfanın altında görünür. Aynı isimde kategori farklı
            sayfalarda olabilir; birbirinden bağımsızdırlar.
          </p>
        </div>

        <div className="grid-2">
          <div className="field">
            <label className="label" htmlFor="kat-ad">
              İsim *
            </label>
            <input
              id="kat-ad"
              name="name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={150}
              placeholder="örn. Nargile Lülesi"
              aria-invalid={errors.name ? true : undefined}
            />
            {errors.name && <p className="error">{errors.name[0]}</p>}
          </div>

          <div className="field">
            <label className="label" htmlFor="kat-slug">
              Slug (adres)
            </label>
            <input
              id="kat-slug"
              name="slug"
              className="input"
              defaultValue={values?.slug ?? ""}
              maxLength={120}
              placeholder="boş bırakılırsa isimden üretilir"
              aria-invalid={errors.slug ? true : undefined}
            />
            {errors.slug ? (
              <p className="error">{errors.slug[0]}</p>
            ) : (
              <p className="hint">
                Adres: /koleksiyon/&lt;sayfa&gt;/&lt;slug&gt; — sayfa içinde benzersiz
                olmalı.
              </p>
            )}
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label className="label" htmlFor="kat-ust">
              Üst kategori
            </label>
            <select
              id="kat-ust"
              name="parentId"
              className="select"
              defaultValue={values?.parentId ?? ""}
            >
              <option value="">— Ana kategori —</option>
              {parentOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <p className="hint">
              Boş bırakılırsa ana kategori olur. Ana kategori seçilirse alt
              kategori olur.
            </p>
          </div>

          <div className="field">
            <label className="label" htmlFor="kat-sira">
              Sıra
            </label>
            <input
              id="kat-sira"
              name="sortOrder"
              type="number"
              min={0}
              max={9999}
              className="input"
              defaultValue={values?.sortOrder ?? 0}
            />
            <p className="hint">Küçük sayı önce gösterilir.</p>
          </div>
        </div>

        <div className="field">
          <label className="label" htmlFor="kat-aciklama">
            Açıklama
          </label>
          <textarea
            id="kat-aciklama"
            name="description"
            className="textarea"
            maxLength={50000}
            defaultValue={values?.description ?? ""}
            placeholder="Kategori sayfasında görünür (isteğe bağlı)."
          />
        </div>

        {/* ==================================================
            COK DILLI ICERIK — Rusca / Ingilizce / Arapca
            (Enes talebi). Panel TURKCE kalir; bunlar musteri
            tarafinda gosterilecek ceviri metinleri, hepsi
            OPSIYONEL. Slug TEK kalir — Turkce isimden turer,
            dile gore degismez.
            ================================================== */}
        <details className="panel">
          <summary className="panel-head" style={{ cursor: "pointer" }}>
            <span className="panel-title">Çeviriler</span>
            <span className="hint">Rusça · İngilizce · Arapça — isteğe bağlı</span>
          </summary>

          <div className="panel-body flex flex-col gap-3.5">
            <div className="grid-2">
              <div className="field">
                <label className="label" htmlFor="kat-ad-ru">
                  İsim (Rusça)
                </label>
                <input
                  id="kat-ad-ru"
                  name="nameRu"
                  className="input"
                  maxLength={150}
                  defaultValue={values?.nameRu ?? ""}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="kat-ad-en">
                  İsim (İngilizce)
                </label>
                <input
                  id="kat-ad-en"
                  name="nameEn"
                  className="input"
                  maxLength={150}
                  defaultValue={values?.nameEn ?? ""}
                />
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="kat-ad-ar">
                İsim (Arapça)
              </label>
              <input
                id="kat-ad-ar"
                name="nameAr"
                className="input"
                dir="rtl"
                maxLength={150}
                defaultValue={values?.nameAr ?? ""}
              />
            </div>

            <div className="field">
              <label className="label" htmlFor="kat-aciklama-ru">
                Açıklama (Rusça)
              </label>
              <textarea
                id="kat-aciklama-ru"
                name="descriptionRu"
                className="textarea"
                rows={3}
                maxLength={50000}
                defaultValue={values?.descriptionRu ?? ""}
              />
            </div>

            <div className="field">
              <label className="label" htmlFor="kat-aciklama-en">
                Açıklama (İngilizce)
              </label>
              <textarea
                id="kat-aciklama-en"
                name="descriptionEn"
                className="textarea"
                rows={3}
                maxLength={50000}
                defaultValue={values?.descriptionEn ?? ""}
              />
            </div>

            <div className="field">
              <label className="label" htmlFor="kat-aciklama-ar">
                Açıklama (Arapça)
              </label>
              <textarea
                id="kat-aciklama-ar"
                name="descriptionAr"
                className="textarea"
                dir="rtl"
                rows={3}
                maxLength={50000}
                defaultValue={values?.descriptionAr ?? ""}
              />
            </div>
          </div>
        </details>

        <ImageUrlField
          name="imageUrl"
          label="Kategori görseli"
          defaultValue={values?.imageUrl ?? ""}
          hint="Medya kütüphanesinden seçin veya URL yapıştırın."
          error={errors.imageUrl?.[0]}
        />

        <label className="check">
          <input
            type="checkbox"
            name="isActive"
            className="checkbox"
            defaultChecked={values?.isActive ?? true}
          />
          Yayında (müşteriye görünür)
        </label>

        <div className="actions">
          {/*
            disabled={pending} — dokuman 43: cift gonderim
            iki kategori olusturur.
          */}
          <button type="submit" className="btn btn--gold btn--sm" disabled={pending}>
            {pending
              ? "Kaydediliyor…"
              : mode === "edit"
                ? "Değişiklikleri kaydet"
                : "Kategori oluştur"}
          </button>

          {onDone && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={onDone}
              disabled={pending}
            >
              Vazgeç
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
