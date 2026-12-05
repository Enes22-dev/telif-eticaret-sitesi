import type { Metadata } from "next";
import Link from "next/link";
import { guardAdminPage } from "@/lib/guard";
import { AdminShell } from "@/components/admin-shell";
import { listMedia } from "./actions";
import { MediaUploader } from "./media-uploader";
import { MediaCard } from "./media-card";
import { MEDIA_PAGE_SIZES } from "@telif-eticaret/core";

// ============================================================
//  MEDYA YONETIMI — dokuman 13 / 20 / 24 / 25
//
//  Butun gorsellerin merkezi yonetim alani. Urunler, kategoriler
//  ve sayfalar buradaki adresi REFERANS ALIR; ayni gorsel
//  birden fazla yerde kullanildiginda tekrar yuklenmez.
//
//  Guvenlik: guardAdminPage + listMedia icindeki requireAdmin.
//  Sayfa korumasi TEK BASINA yeterli sayilmaz (MADDE 1.2).
// ============================================================

export const metadata: Metadata = { title: "Medya" };

// Yeni yuklenen gorsel aninda gorunmeli; onbellekten servis
// edilen bir liste "yükledim ama gelmedi" izlenimi verir.
export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  q?: string;
  sayfa?: string;
  adet?: string;
}>;

export default async function MediaPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  await guardAdminPage();
  const sp = await searchParams;

  const query = sp.q?.toString().slice(0, 100) ?? "";

  // Sinirlar server tarafinda dogrulanir (mediaListSchema);
  // buradaki donusum yalnizca URL'i temizlemek icin.
  const { items, total, page, perPage, pageCount } = await listMedia({
    q: query || undefined,
    page: sp.sayfa,
    perPage: sp.adet,
  });

  /** Sayfalama baglantisi — mevcut arama ve adet korunur. */
  function href(next: number): string {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (perPage !== 50) params.set("adet", String(perPage));
    if (next > 1) params.set("sayfa", String(next));
    const qs = params.toString();
    return qs ? `/medya?${qs}` : "/medya";
  }

  return (
    <AdminShell>
      <div className="stack">
        <div className="page-head">
          <div>
            <h1 className="page-title">Medya yönetimi</h1>
            <p className="page-sub">
              {total} görsel · ürün ve sayfa görselleri buradan yönetilir
            </p>
          </div>
        </div>

        <MediaUploader />

        <div className="panel">
          <div className="panel-head">
            <h2 className="panel-title">Görsel kütüphanesi</h2>
          </div>

          {/* ------------ ARAMA + SAYFA BOYUTU ------------ */}
          <form className="toolbar" method="get">
            <div className="field" style={{ flex: "1 1 16rem", minWidth: 0 }}>
              <label className="label" htmlFor="medya-ara">
                Görsel ara
              </label>
              <input
                id="medya-ara"
                name="q"
                className="input"
                defaultValue={query}
                maxLength={100}
                placeholder="Dosya adına göre…"
              />
            </div>

            <div className="field" style={{ minWidth: "8rem" }}>
              <label className="label" htmlFor="medya-adet">
                Sayfa başına
              </label>
              <select
                id="medya-adet"
                name="adet"
                className="select"
                defaultValue={String(perPage)}
              >
                {MEDIA_PAGE_SIZES.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="btn btn--ghost btn--sm">
              Filtrele
            </button>

            {query && (
              <Link href="/medya" className="link">
                Temizle
              </Link>
            )}
          </form>

          <div className="panel-body">
            {items.length === 0 ? (
              <p className="empty">
                {query
                  ? `"${query}" için görsel bulunamadı.`
                  : "Henüz görsel yok. Yukarıdan yükleyebilirsiniz."}
              </p>
            ) : (
              <div className="media-grid">
                {items.map((m) => (
                  <MediaCard key={m.id} item={m} />
                ))}
              </div>
            )}
          </div>

          {/* ------------ SAYFALAMA — dokuman 25 ------------ */}
          {pageCount > 1 && (
            <div className="pager">
              <span>
                Sayfa {page} / {pageCount}
              </span>

              <div className="actions">
                {page > 1 ? (
                  <Link href={href(page - 1)} className="btn btn--ghost btn--sm">
                    Önceki
                  </Link>
                ) : (
                  <button type="button" className="btn btn--ghost btn--sm" disabled>
                    Önceki
                  </button>
                )}

                {page < pageCount ? (
                  <Link href={href(page + 1)} className="btn btn--ghost btn--sm">
                    Sonraki
                  </Link>
                ) : (
                  <button type="button" className="btn btn--ghost btn--sm" disabled>
                    Sonraki
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
}
