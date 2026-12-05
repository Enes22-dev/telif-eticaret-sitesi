"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  deleteProductAction,
  duplicateProductAction,
  permanentlyDeleteProductAction,
  reorderProductsAction,
  restoreProductAction,
  toggleProductActiveAction,
  type CatalogProduct,
} from "./simple-actions";
import { ConfirmAction } from "@/components/confirm-action";
import { useToast } from "@/components/toast";

// ============================================================
//  URUN TABLOSU — dokuman 5 / 6 / 29 / 30
//
//  Kolonlar: Sıra · Görsel · İsim · Kod · Fiyat · Stok · Durum · İşlemler
//  İşlemler: Düzenle · Kopyala · Sil
//
//  SIRALAMA
//
//  Surukleme yalnizca TEK kategori goruntulenirken acilir
//  (sortable). "Tümü" gorunumunde satirlar farkli kategorilere
//  ait olurdu ve tek bir sira numarasi anlam tasimazdi.
//
//  Birakildiginda yeni sira ONCE ekranda uygulanir, SONRA
//  sunucuya gonderilir. Sunucu reddederse eski siraya geri
//  donulur — kullanici yanlis bir sirayi dogru sanmasin.
// ============================================================

export function ProductTable({
  products,
  categoryId,
  sortable,
}: {
  products: CatalogProduct[];
  /** Siralama icin gerekli — yalnizca tek kategori seciliyken dolu. */
  categoryId: string | null;
  sortable: boolean;
}) {
  const [rows, setRows] = useState(products);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [, startTransition] = useTransition();

  const router = useRouter();
  const { toast } = useToast();

  /*
    Sunucudan yeni liste gelince (filtre degisti, siralama
    kaydedildi, sayfa yenilendi) yerel durumu tazeliyoruz.

    Bu is EFEKTLE yapilmaz. Efekt once eski satirlari
    ekrana basar, sonra ikinci bir render tetikler; kullanici
    bir kare boyunca eski listeyi gorur. Render sirasinda
    ayarlamak React'in onerdigi yoldur: guncelleme, ekrana
    hicbir sey basilmadan once uygulanir.
  */
  const [lastProducts, setLastProducts] = useState(products);
  if (lastProducts !== products) {
    setLastProducts(products);
    setRows(products);
  }

  /** Kopyala ve durum degistirme icin ortak sarmalayici. */
  function run(
    id: string,
    action: (fd: FormData) => Promise<{ ok: boolean; message: string }>,
  ) {
    if (busyId) return; // dokuman 43 — cift tiklama engeli
    setBusyId(id);

    startTransition(async () => {
      try {
        const fd = new FormData();
        fd.set("id", id);
        const result = await action(fd);
        toast(result.message, result.ok ? "ok" : "err");
        if (result.ok) router.refresh();
      } catch {
        toast("İşlem tamamlanamadı. Lütfen tekrar deneyin.", "err");
      } finally {
        setBusyId(null);
      }
    });
  }

  function persistOrder(next: CatalogProduct[], previous: CatalogProduct[]) {
    if (!categoryId) return;

    setSaving(true);

    startTransition(async () => {
      try {
        const fd = new FormData();
        fd.set("categoryId", categoryId);
        fd.set("ids", next.map((p) => p.id).join(","));

        const result = await reorderProductsAction(fd);

        if (result.ok) {
          toast(result.message, "ok");
        } else {
          // Sunucu reddetti — ekrandaki sirayi geri al.
          // Yoksa kullanici kaydedilmemis bir sirayi
          // kaydedilmis sanip devam ederdi.
          setRows(previous);
          toast(result.message, "err");
        }
      } catch {
        setRows(previous);
        toast("Sıralama kaydedilemedi.", "err");
      } finally {
        setSaving(false);
      }
    });
  }

  function drop(targetId: string) {
    setOverId(null);

    if (!dragId || dragId === targetId) {
      setDragId(null);
      return;
    }

    const from = rows.findIndex((p) => p.id === dragId);
    const to = rows.findIndex((p) => p.id === targetId);
    setDragId(null);

    if (from === -1 || to === -1) return;

    const next = [...rows];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);

    const previous = rows;
    setRows(next); // once ekran — surukleme akici kalsin
    persistOrder(next, previous);
  }

  if (rows.length === 0) {
    return <p className="empty">Bu kategoride ürün yok.</p>;
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            {sortable && <th style={{ width: "3.5rem" }}>Sıra</th>}
            <th style={{ width: "3rem" }} aria-label="Görsel" />
            <th>İsim</th>
            <th>Kod</th>
            <th className="num">Fiyat</th>
            <th className="num">Stok</th>
            <th>Durum</th>
            <th aria-label="İşlemler" />
          </tr>
        </thead>

        <tbody>
          {rows.map((p, index) => {
            const busy = busyId === p.id;

            return (
              <tr
                key={p.id}
                data-dragging={dragId === p.id || undefined}
                data-drop={overId === p.id && dragId !== p.id ? true : undefined}
                onDragOver={
                  sortable
                    ? (e) => {
                        e.preventDefault();
                        setOverId(p.id);
                      }
                    : undefined
                }
                onDragLeave={sortable ? () => setOverId(null) : undefined}
                onDrop={sortable ? () => drop(p.id) : undefined}
              >
                {sortable && (
                  <td>
                    <div className="flex items-center gap-1.5">
                      {/*
                        draggable YALNIZCA tutamakta. Satirin
                        tamami suruklenebilir olsaydi metin
                        secmek imkansizlasirdi.
                      */}
                      <span
                        className="drag-handle"
                        draggable={!saving}
                        onDragStart={() => setDragId(p.id)}
                        onDragEnd={() => {
                          setDragId(null);
                          setOverId(null);
                        }}
                        role="button"
                        tabIndex={-1}
                        aria-label={`${p.name} sırasını değiştir`}
                        title="Sürükleyerek sırala"
                      >
                        ☰
                      </span>
                      <span className="order-num">{index + 1}</span>
                    </div>
                  </td>
                )}

                <td>
                  {p.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.imageUrl} alt="" className="thumb" />
                  ) : (
                    <span className="thumb thumb--empty">—</span>
                  )}
                </td>

                <td>
                  <Link
                    href={`/urunler/${p.id}`}
                    style={{ color: "var(--color-text)", textDecoration: "none" }}
                  >
                    {p.name}
                  </Link>

                  <div
                    className="text-[0.625rem]"
                    style={{ color: "var(--color-faint)" }}
                  >
                    {/*
                      Sayfa adi kategoriden turer. Kategoriye sayfa
                      atanmamissa urun musteri tarafinda GORUNMEZ —
                      bunu satirda soylemek, "ürünü ekledim ama
                      sitede yok" sorusunu bastan onluyor.
                    */}
                    {p.pageName ? (
                      <>
                        {p.pageName} / {p.categoryName}
                      </>
                    ) : (
                      <span style={{ color: "var(--color-warn)" }}>
                        Sayfasız kategori: {p.categoryName}
                      </span>
                    )}
                    {p.variantCount > 1 && ` · ${p.variantCount} varyant`}
                    {p.isFeatured && " · öne çıkan"}
                  </div>

                  {/* Kart rozetleri — musteri kartinda ne gorunuyor */}
                  {(p.badges.discount || p.badges.popular || p.badges.isNew) && (
                    <div className="mt-1 flex flex-wrap gap-1">
                      {p.badges.discount && (
                        <span className="badge badge--warn">İndirim</span>
                      )}
                      {p.badges.popular && (
                        <span className="badge badge--info">Popüler</span>
                      )}
                      {p.badges.isNew && (
                        <span className="badge badge--ok">Yeni</span>
                      )}
                    </div>
                  )}
                </td>

                <td className="mono" style={{ color: "var(--color-dim)" }}>
                  {p.sku ?? "—"}
                </td>

                <td className="num mono">{p.price} ₺</td>

                <td className="num mono">
                  <span
                    style={{
                      color: p.stock === 0 ? "var(--color-danger)" : "var(--color-text)",
                    }}
                  >
                    {p.stock}
                  </span>
                </td>

                <td>
                  {p.archived ? (
                    <span className="badge badge--muted">Silinmiş</span>
                  ) : (
                    // Durum dogrudan listeden degistirilir (dokuman 5).
                    <button
                      type="button"
                      className={`badge ${p.isActive ? "badge--ok" : "badge--muted"}`}
                      style={{ border: "none", cursor: "pointer", font: "inherit" }}
                      onClick={() => run(p.id, toggleProductActiveAction)}
                      disabled={busy}
                      title={p.isActive ? "Yayından kaldır" : "Yayına al"}
                    >
                      <span className="dot" aria-hidden="true" />
                      {p.isActive ? "Yayında" : "Pasif"}
                    </button>
                  )}
                </td>

                <td>
                  <div className="row-actions">
                    <Link
                      href={`/urunler/${p.id}`}
                      className="btn btn--ghost btn--sm"
                    >
                      Düzenle
                    </Link>

                    {p.archived ? (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => run(p.id, restoreProductAction)}
                        disabled={busy}
                      >
                        {busy ? "…" : "Geri al"}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => run(p.id, duplicateProductAction)}
                        disabled={busy}
                      >
                        {busy ? "…" : "Kopyala"}
                      </button>
                    )}

                    {!p.archived && (
                      <ConfirmAction
                        action={deleteProductAction}
                        fields={{ id: p.id }}
                        title="Ürünü sil"
                        message={`"${p.name}" ürününü silmek istediğinize emin misiniz?`}
                        warning="Ürün mağazadan kaldırılır ve açık sepetlerden çıkarılır. Geçmiş siparişler etkilenmez."
                        triggerLabel="Sil"
                        onDone={() => router.refresh()}
                      />
                    )}

                    {/*
                      KESIN SIL — yalnizca zaten silinmis (arsivli)
                      urunlerde gorunur. "Silinmişler dahil" filtresi
                      acilmadan bu satir zaten listede gorunmez.
                      DB kaydini FIZIKSEL olarak kaldirir; markanin
                      "urun sayisi" ve medya "kullanimda" kontrolu
                      gibi yerlerde bir daha HIC gorunmesin isteniyorsa
                      kullanilir. Gecmis siparisi olan urunu sunucu
                      zaten reddeder (bkz. permanentlyDeleteProductAction).
                    */}
                    {p.archived && (
                      <ConfirmAction
                        action={permanentlyDeleteProductAction}
                        fields={{ id: p.id }}
                        title="Ürünü kalıcı olarak sil"
                        message={`"${p.name}" veritabanından TAMAMEN silinsin mi? Bu işlem GERİ ALINAMAZ.`}
                        warning="Ürün hiçbir yerde görünmeyecek şekilde tamamen kaldırılır. Geçmişte sipariş edilmişse silme reddedilir."
                        triggerLabel="Kesin sil"
                        confirmLabel="Kalıcı olarak sil"
                        pendingLabel="Siliniyor…"
                        onDone={() => router.refresh()}
                      />
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {saving && (
        <p className="hint" style={{ padding: "0.5rem 1rem" }}>
          Sıralama kaydediliyor…
        </p>
      )}
    </div>
  );
}
