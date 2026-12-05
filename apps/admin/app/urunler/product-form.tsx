"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  createSimpleProductAction,
  updateSimpleProductAction,
  type SimpleProductState,
} from "./simple-actions";
import { ImageUrlField } from "@/components/image-url-field";
import { useToast } from "@/components/toast";

// ============================================================
//  URUN FORMU — dokuman 7 / 28
//
//  Ekleme ve duzenleme AYNI bilesendir (mode="create" |
//  mode="edit"). Kod tekrari yok: yeni bir alan eklendiginde
//  iki forma birden eklemek gerekmiyor, dolayisiyla birinde
//  unutulmasi da mumkun degil.
//
//  DOSYA YUKLEME YOKTUR — dokuman 12. Gorsel yalnizca medya
//  kutuphanesinden gelen adresle baglanir.
// ============================================================

export type ProductFormValues = {
  id: string;
  name: string;
  /** Cok dilli ad/aciklama — bkz. "Çeviriler" katlanır paneli asagida. */
  nameRu: string | null;
  nameEn: string | null;
  nameAr: string | null;
  slug: string;
  sku: string;
  shortDesc: string | null;
  shortDescRu: string | null;
  shortDescEn: string | null;
  shortDescAr: string | null;
  description: string | null;
  descriptionRu: string | null;
  descriptionEn: string | null;
  descriptionAr: string | null;
  categoryId: string;
  brandId: string | null;
  price: string;
  stock: number;
  imageUrl: string | null;
  atelierPart: string | null;
  isActive: boolean;
  isFeatured: boolean;
  isDiscount: boolean;
  isPopular: boolean;
  isNew: boolean;
  /** Kategorinin bagli oldugu sayfa — form acilirken secili gelir. */
  collectionId: string | null;
  /** false ise urunun birden fazla varyanti var; fiyat/stok burada duzenlenmez. */
  simpleEditable: boolean;
  variantCount: number;
};

export type CategoryChoice = {
  id: string;
  name: string;
  parentId: string | null;
  /** Kategorinin sayfasi. null ise kategori hicbir sayfada gorunmez. */
  collectionId: string | null;
};

export type BrandChoice = { id: string; name: string };

/** Sayfa secenegi — TELIF_ETICARET, demo-sade, demo-klasik, demo-modern, ATÖLYE… */
export type PageChoice = { id: string; name: string };

const EMPTY: SimpleProductState = { status: "idle" };

/** Atolye sayfasindaki parca gruplari. Bos = atolyede gosterme. */
const ATELIER_PARTS = [
  { value: "", label: "— Atölye sayfasında gösterme —" },
  { value: "SISE", label: "Şişe" },
  { value: "LULE", label: "Lüle" },
  { value: "MARPUC", label: "Marpuç" },
  { value: "SER", label: "Ser" },
];

export function ProductForm({
  mode,
  categories,
  brands,
  pages,
  values,
  /** Yeni urun ekranindan gelindiyse hangi kategori onceden secili. */
  presetCategoryId,
}: {
  mode: "create" | "edit";
  categories: CategoryChoice[];
  brands: BrandChoice[];
  pages: PageChoice[];
  values?: ProductFormValues;
  presetCategoryId?: string;
}) {
  const action =
    mode === "edit" ? updateSimpleProductAction : createSimpleProductAction;

  const [state, formAction, pending] = useActionState(action, EMPTY);

  const router = useRouter();
  const { toast } = useToast();

  const [isActive, setIsActive] = useState(values?.isActive ?? true);
  const [isFeatured, setIsFeatured] = useState(values?.isFeatured ?? false);

  // Kart rozetleri — dokuman 9-13.
  const [isDiscount, setIsDiscount] = useState(values?.isDiscount ?? false);
  const [isPopular, setIsPopular] = useState(values?.isPopular ?? false);
  const [isNew, setIsNew] = useState(values?.isNew ?? false);

  /*
    SAYFA → KATEGORI KASKADI (dokuman 8)

    Once sayfa secilir, kategori listesi o sayfaya daralir.
    Boylece "demo-sade urununu yanlislikla TELIF_ETICARET/Nargile'ye ekleme"
    hatasi bastan imkansiz hale gelir — iki sayfada da
    "Nargile" adli kategori olabilir ve duz bir listede
    hangisinin hangisi oldugu anlasilmaz.

    Baslangic degeri: duzenlemede urunun mevcut kategorisinin
    sayfasi; yeni urunde onceden secili kategori varsa onunki.
  */
  const presetPage =
    values?.collectionId ??
    categories.find((c) => c.id === presetCategoryId)?.collectionId ??
    (pages.length === 1 ? pages[0].id : "");

  const [pageId, setPageId] = useState(presetPage ?? "");
  const [categoryId, setCategoryId] = useState(
    values?.categoryId ?? presetCategoryId ?? "",
  );

  useEffect(() => {
    if (state.status === "success") {
      toast(state.message, "ok");

      if (mode === "create" && state.productId) {
        // Yeni urunun duzenleme ekranina gec: yonetici hemen
        // varyant/koleksiyon ekleyebilsin ve "kaydettim ama
        // nerede?" sorusu olusmasin.
        router.push(`/urunler/${state.productId}`);
      } else {
        router.refresh();
      }
    }

    if (state.status === "error") {
      toast(state.message, "err");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const errors = state.status === "error" ? (state.fieldErrors ?? {}) : {};

  /*
    Kategori secenekleri.

    1. Once SECILI SAYFAYA daraltilir (dokuman 8). Sayfa
       secilmemisse liste bos kalir; once sayfa secilmeli.

       Bu daraltma bir kolaylik degil, HATA ONLEYICIDIR:
       "Nargile" adli kategori hem TELIF_ETICARET hem demo-sade altinda
       olabilir. Duz bir listede ikisi yan yana gorunur ve
       urun kolayca yanlis markaya eklenir.

    2. Sonra hiyerarsik gosterilir (dokuman 10):

           Nargile
           └─ Lüle
  */
  const inPage = pageId
    ? categories.filter((c) => c.collectionId === pageId)
    : [];

  const roots = inPage.filter((c) => c.parentId === null);
  const options: { id: string; label: string }[] = [];

  for (const root of roots) {
    options.push({ id: root.id, label: root.name });
    for (const child of inPage.filter((c) => c.parentId === root.id)) {
      options.push({ id: child.id, label: `  └─ ${child.name}` });
    }
  }

  // Ustu bu sayfada olmayan kategoriler de secilebilmeli.
  const placed = new Set(options.map((o) => o.id));
  for (const c of inPage.filter((x) => !placed.has(x.id))) {
    options.push({ id: c.id, label: c.name });
  }

  /*
    Sayfa degisince secili kategori artik gecersiz olabilir.

    Render sirasinda temizliyoruz; efektle yapilsaydi form bir
    kare boyunca baska sayfaya ait kategoriyi secili gosterir
    ve o an kaydedilirse yanlis veri yazilirdi.
  */
  const categoryStillValid =
    categoryId === "" || options.some((o) => o.id === categoryId);
  if (!categoryStillValid) setCategoryId("");


  const priceLocked = mode === "edit" && values && !values.simpleEditable;

  return (
    <form action={formAction} className="panel">
      <div className="panel-head">
        <h2 className="panel-title">
          {mode === "edit" ? "Ürün bilgileri" : "Yeni ürün"}
        </h2>
      </div>

      <div className="panel-body flex flex-col gap-3.5">
        {mode === "edit" && values && (
          <input type="hidden" name="id" value={values.id} />
        )}

        {/*
          Checkbox isaretli degilse FormData'ya HIC girmez.
          Gizli alan, sunucunun "gonderilmedi = false" ile
          "alan yok = hata" durumlarini ayirt etmesini saglar.
        */}
        <input type="hidden" name="isActive" value={isActive ? "on" : "off"} />
        <input
          type="hidden"
          name="isFeatured"
          value={isFeatured ? "on" : "off"}
        />

        {/*
          Kart etiketleri de gizli alan ister.

          Bunlar eksikti: kutular ekranda calisiyor gorunuyor
          ama degerleri FormData'ya HIC girmiyordu, sunucu her
          seferinde false okuyordu. Belirti "isaretliyorum,
          kaydediyorum, hicbir sey degismiyor" seklindeydi.
        */}
        <input
          type="hidden"
          name="isDiscount"
          value={isDiscount ? "on" : "off"}
        />
        <input
          type="hidden"
          name="isPopular"
          value={isPopular ? "on" : "off"}
        />
        <input type="hidden" name="isNew" value={isNew ? "on" : "off"} />

        {/* ---------------- TEMEL ---------------- */}

        <div className="grid-2">
          <div className="field">
            <label className="label" htmlFor="urun-ad">
              Ürün adı *
            </label>
            <input
              id="urun-ad"
              name="name"
              className="input"
              defaultValue={values?.name ?? ""}
              required
              maxLength={150}
              placeholder="örn. (Telif)-ETicaret-Sitesi El Yapımı Lüle"
              aria-invalid={errors.name ? true : undefined}
            />
            {errors.name && <p className="error">{errors.name[0]}</p>}
          </div>

          <div className="field">
            <label className="label" htmlFor="urun-kod">
              Ürün kodu (PLU / SKU)
            </label>
            <input
              id="urun-kod"
              name="sku"
              className="input mono"
              defaultValue={values?.sku ?? ""}
              maxLength={50}
              placeholder="boş bırakılırsa otomatik üretilir"
              aria-invalid={errors.sku ? true : undefined}
            />
            {errors.sku ? (
              <p className="error">{errors.sku[0]}</p>
            ) : (
              <p className="hint">Büyük harf, rakam ve tire.</p>
            )}
          </div>
        </div>

        {/* ---------------- KATEGORI / MARKA ---------------- */}

        <div className="grid-2">
          {/*
            SAYFA — kategori listesini belirler.

            Kaydedilen bir alan DEGIL (name yok): urunun sayfasi
            kategorisinden turer. Buradaki rolu, dogru kategoriyi
            bulmayi kolaylastirmak ve YANLIS SECIMI ENGELLEMEK.

            "Nargile" adli kategori hem TELIF_ETICARET hem demo-sade altinda
            olabilir; duz bir listede ikisi yan yana gorunur ve
            urun kolayca yanlis markaya eklenir.
          */}
          <div className="field">
            <label className="label" htmlFor="urun-sayfa">
              Sayfa *
            </label>
            <select
              id="urun-sayfa"
              className="select"
              value={pageId}
              onChange={(e) => setPageId(e.target.value)}
              required
            >
              <option value="">— Sayfa seçin —</option>
              {pages.map((pg) => (
                <option key={pg.id} value={pg.id}>
                  {pg.name}
                </option>
              ))}
            </select>
            <p className="hint">Ürün bu markanın altında satılacak.</p>
          </div>

          <div className="field">
            <label className="label" htmlFor="urun-kategori">
              Kategori *
            </label>
            <select
              id="urun-kategori"
              name="categoryId"
              className="select"
              required
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              disabled={!pageId}
              aria-invalid={errors.categoryId ? true : undefined}
            >
              <option value="" disabled>
                {pageId ? "— Kategori seçin —" : "Önce sayfa seçin"}
              </option>
              {options.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>

            {errors.categoryId ? (
              <p className="error">{errors.categoryId[0]}</p>
            ) : pageId && options.length === 0 ? (
              <p className="error">
                Bu sayfanın kategorisi yok. Önce Kategoriler ekranından ekleyin.
              </p>
            ) : null}
          </div>
        </div>

        <div className="grid-2">

          <div className="field">
            <label className="label" htmlFor="urun-marka">
              Marka
            </label>
            <select
              id="urun-marka"
              name="brandId"
              className="select"
              defaultValue={values?.brandId ?? ""}
            >
              <option value="">— Marka yok —</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
            <p className="hint">(Telif)-ETicaret-Sitesi · demo-sade · demo-klasik · demo-modern</p>
          </div>
        </div>

        {/* ---------------- FIYAT / STOK ---------------- */}

        {priceLocked ? (
          <p className="notice notice--warn">
            Bu ürünün {values?.variantCount} varyantı var. Fiyat ve stok, aşağıdaki{" "}
            <strong>Varyantlar</strong> panelinden yönetiliyor.
          </p>
        ) : (
          <div className="grid-2">
            <div className="field">
              <label className="label" htmlFor="urun-fiyat">
                Fiyat (₺) *
              </label>
              <input
                id="urun-fiyat"
                name="price"
                className="input mono"
                inputMode="decimal"
                defaultValue={values?.price ?? ""}
                required
                placeholder="590.00"
                aria-invalid={errors.price ? true : undefined}
              />
              {errors.price ? (
                <p className="error">{errors.price[0]}</p>
              ) : (
                <p className="hint">Nokta veya virgül kullanabilirsiniz.</p>
              )}
            </div>

            <div className="field">
              <label className="label" htmlFor="urun-stok">
                Stok *
              </label>
              <input
                id="urun-stok"
                name="stock"
                type="number"
                min={0}
                max={1000000}
                className="input mono"
                defaultValue={values?.stock ?? 0}
                required
                aria-invalid={errors.stock ? true : undefined}
              />
              {errors.stock && <p className="error">{errors.stock[0]}</p>}
            </div>
          </div>
        )}

        {/*
          Kilitli durumda da alanlar GONDERILMELI: sunucu semasi
          fiyat ve stok bekliyor. Mevcut degerleri gizli alanla
          geciriyoruz; sunucu coklu varyantta zaten dokunmuyor.
        */}
        {priceLocked && values && (
          <>
            <input type="hidden" name="price" value={values.price} />
            <input type="hidden" name="stock" value={values.stock} />
          </>
        )}

        {/* ---------------- GORSEL ---------------- */}

        <ImageUrlField
          name="imageUrl"
          label="Ürün görseli"
          defaultValue={values?.imageUrl ?? ""}
          hint="Medya sayfasından kopyalanan adres. Bu ekranda dosya yükleme yoktur."
          error={errors.imageUrl?.[0]}
        />

        {/* ---------------- ACIKLAMA ---------------- */}

        <div className="field">
          <label className="label" htmlFor="urun-kisa">
            Kısa açıklama
          </label>
          <input
            id="urun-kisa"
            name="shortDesc"
            className="input"
            maxLength={300}
            defaultValue={values?.shortDesc ?? ""}
            placeholder="Ürün kartında görünen tek satır."
          />
        </div>

        <div className="field">
          <label className="label" htmlFor="urun-aciklama">
            Açıklama
          </label>
          <textarea
            id="urun-aciklama"
            name="description"
            className="textarea"
            rows={5}
            maxLength={50000}
            defaultValue={values?.description ?? ""}
            placeholder="Ürün sayfasında görünen detaylı açıklama."
          />
        </div>

        {/* ==================================================
            COK DILLI ICERIK — Rusca / Ingilizce / Arapca
            (Enes talebi). Panel TURKCE kalir; bunlar musteri
            tarafinda gosterilecek ceviri metinleri. Hepsi
            OPSIYONEL — bos birakilabilir, sonra doldurulur.
            <details> ile katlanmis: her urun eklerken 9 fazladan
            alanla karsilasmak gerekmiyor, ihtiyac oldugunda acilir.
            ================================================== */}
        <details className="panel">
          <summary className="panel-head" style={{ cursor: "pointer" }}>
            <span className="panel-title">Çeviriler</span>
            <span className="hint">Rusça · İngilizce · Arapça — isteğe bağlı</span>
          </summary>

          <div className="panel-body flex flex-col gap-3.5">
            <div className="grid-2">
              <div className="field">
                <label className="label" htmlFor="urun-ad-ru">
                  Ürün adı (Rusça)
                </label>
                <input
                  id="urun-ad-ru"
                  name="nameRu"
                  className="input"
                  maxLength={150}
                  defaultValue={values?.nameRu ?? ""}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="urun-ad-en">
                  Ürün adı (İngilizce)
                </label>
                <input
                  id="urun-ad-en"
                  name="nameEn"
                  className="input"
                  maxLength={150}
                  defaultValue={values?.nameEn ?? ""}
                />
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="urun-ad-ar">
                Ürün adı (Arapça)
              </label>
              <input
                id="urun-ad-ar"
                name="nameAr"
                className="input"
                dir="rtl"
                maxLength={150}
                defaultValue={values?.nameAr ?? ""}
              />
            </div>

            <div className="grid-2">
              <div className="field">
                <label className="label" htmlFor="urun-kisa-ru">
                  Kısa açıklama (Rusça)
                </label>
                <input
                  id="urun-kisa-ru"
                  name="shortDescRu"
                  className="input"
                  maxLength={300}
                  defaultValue={values?.shortDescRu ?? ""}
                />
              </div>
              <div className="field">
                <label className="label" htmlFor="urun-kisa-en">
                  Kısa açıklama (İngilizce)
                </label>
                <input
                  id="urun-kisa-en"
                  name="shortDescEn"
                  className="input"
                  maxLength={300}
                  defaultValue={values?.shortDescEn ?? ""}
                />
              </div>
            </div>

            <div className="field">
              <label className="label" htmlFor="urun-kisa-ar">
                Kısa açıklama (Arapça)
              </label>
              <input
                id="urun-kisa-ar"
                name="shortDescAr"
                className="input"
                dir="rtl"
                maxLength={300}
                defaultValue={values?.shortDescAr ?? ""}
              />
            </div>

            <div className="field">
              <label className="label" htmlFor="urun-aciklama-ru">
                Açıklama (Rusça)
              </label>
              <textarea
                id="urun-aciklama-ru"
                name="descriptionRu"
                className="textarea"
                rows={4}
                maxLength={50000}
                defaultValue={values?.descriptionRu ?? ""}
              />
            </div>

            <div className="field">
              <label className="label" htmlFor="urun-aciklama-en">
                Açıklama (İngilizce)
              </label>
              <textarea
                id="urun-aciklama-en"
                name="descriptionEn"
                className="textarea"
                rows={4}
                maxLength={50000}
                defaultValue={values?.descriptionEn ?? ""}
              />
            </div>

            <div className="field">
              <label className="label" htmlFor="urun-aciklama-ar">
                Açıklama (Arapça)
              </label>
              <textarea
                id="urun-aciklama-ar"
                name="descriptionAr"
                className="textarea"
                dir="rtl"
                rows={4}
                maxLength={50000}
                defaultValue={values?.descriptionAr ?? ""}
              />
            </div>
          </div>
        </details>

        {/* ---------------- ATOLYE + DURUM ---------------- */}

        <div className="grid-2">
          <div className="field">
            <label className="label" htmlFor="urun-atolye">
              Atölye parçası
            </label>
            <select
              id="urun-atolye"
              name="atelierPart"
              className="select"
              defaultValue={values?.atelierPart ?? ""}
            >
              {ATELIER_PARTS.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </select>
            <p className="hint">
              Seçilirse ürün Atölye sayfasında ilgili bölümde çıkar.
            </p>
          </div>

          <div className="field">
            <span className="label">Durum</span>

            <label className="check">
              <input
                type="checkbox"
                className="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Yayında (müşteriye görünür)
            </label>

            <label className="check">
              <input
                type="checkbox"
                className="checkbox"
                checked={isFeatured}
                // Pasif urun one cikarilamaz: ana sayfada
                // tiklanamayan bir kart olusurdu.
                disabled={!isActive}
                onChange={(e) => setIsFeatured(e.target.checked)}
              />
              Ana sayfada öne çıkar
            </label>
          </div>
        </div>

        {/* ==================================================
            KART ETIKETLERI — dokuman 9-13

            Urun kartinin kosesinde rozet olarak gorunur.
            Birden fazlasi ayni anda secilebilir.

            "Tükendi" BURADA YOK: o stok ve satis durumundan
            HESAPLANIR. Elle bir kutu olsaydi, stok bitince
            isaretlemeyi unutan biri yuzunden satilamayan urun
            "satista" gorunurdu.
            ================================================== */}
        <div className="field">
          <span className="label">Kart etiketleri</span>

          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <label className="check">
              <input
                type="checkbox"
                className="checkbox"
                checked={isDiscount}
                onChange={(e) => setIsDiscount(e.target.checked)}
              />
              İndirim
            </label>

            <label className="check">
              <input
                type="checkbox"
                className="checkbox"
                checked={isPopular}
                onChange={(e) => setIsPopular(e.target.checked)}
              />
              Popüler
            </label>

            <label className="check">
              <input
                type="checkbox"
                className="checkbox"
                checked={isNew}
                onChange={(e) => setIsNew(e.target.checked)}
              />
              Yeni
            </label>
          </div>

          <p className="hint">
            Ürün kartının köşesinde rozet olarak görünür. &quot;Tükendi&quot;
            stoktan otomatik hesaplanır, elle işaretlenmez.
          </p>
        </div>

        <div className="actions">
          <button
            type="submit"
            className="btn btn--gold btn--sm"
            disabled={pending}
          >
            {pending
              ? "Kaydediliyor…"
              : mode === "edit"
                ? "Değişiklikleri kaydet"
                : "Ürünü oluştur"}
          </button>

          <Link href="/urunler" className="btn btn--ghost btn--sm">
            Listeye dön
          </Link>
        </div>
      </div>
    </form>
  );
}
