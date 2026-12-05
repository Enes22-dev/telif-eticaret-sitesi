-- ============================================================
--  SAYFA → KATEGORI → URUN HIYERARSISI + URUN ETIKETLERI
--
--  1) Category.collectionId : kategori artik bir SAYFAYA bagli
--  2) Category slug'i sayfa icinde benzersiz (global degil)
--  3) Product.isDiscount / isPopular / isNew : kart rozetleri
--
--  Mevcut veri KORUNUR. Hicbir kolon veya tablo dusurulmez;
--  yalnizca Category.slug uzerindeki GLOBAL benzersizlik
--  kisiti, sayfa bazli benzersizlikle degistirilir.
-- ============================================================

-- ---------- 1) Kategori → Sayfa ----------

ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "collectionId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Category_collectionId_fkey'
  ) THEN
    -- Sayfa arsivlenirse kategoriler SAHIPSIZ kalir (SET NULL),
    -- silinmez. Kategoriye bagli urunler duruyor olabilir;
    -- zincirleme silme gecmis siparisleri bozardi.
    ALTER TABLE "Category"
      ADD CONSTRAINT "Category_collectionId_fkey"
      FOREIGN KEY ("collectionId") REFERENCES "Collection"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS "Category_collectionId_sortOrder_idx"
  ON "Category"("collectionId", "sortOrder");

-- ---------- 2) Slug: global benzersiz → sayfa icinde benzersiz ----------
--
--  Sistemin temel kurali "TELIF_ETICARET / Nargile" ile "demo-sade / Nargile"
--  ayri kategorilerdir. Global benzersizlik bunu imkansiz
--  kilardi: ikinci sayfaya ayni adla kategori acilamazdi.
--
--  NOT: Postgres'te NULL'lar birbirinden FARKLI sayilir, yani
--  sayfasi atanmamis kategoriler ayni slug'i tasiyabilir.
--  Bu kayitlar musteri tarafinda zaten gorunmuyor.

DROP INDEX IF EXISTS "Category_slug_key";

CREATE UNIQUE INDEX IF NOT EXISTS "Category_collectionId_slug_key"
  ON "Category"("collectionId", "slug");

-- ---------- 3) Mevcut kategorileri sayfalara ata ----------
--
--  Guvenli cikarim: bir kategorinin TUM urunleri TEK BIR
--  koleksiyona aitse, kategori o sayfaya baglanir.
--
--  Urunleri birden fazla koleksiyona dagilmis ya da hic urunu
--  olmayan kategoriler NULL kalir. Tahmin yurutmuyoruz:
--  yanlis sayfaya baglanmis bir kategori, musteriye yanlis
--  markanin urununu gosterir. Bu kayitlar yonetim panelinde
--  "Sayfa atanmamis" olarak isaretlenir ve elle atanir.

WITH tek_koleksiyon AS (
  SELECT p."categoryId",
         MIN(pc."collectionId") AS collection_id
  FROM "Product" p
  JOIN "ProductCollection" pc ON pc."productId" = p."id"
  WHERE p."deletedAt" IS NULL
  GROUP BY p."categoryId"
  HAVING COUNT(DISTINCT pc."collectionId") = 1
)
UPDATE "Category" c
SET "collectionId" = tek_koleksiyon.collection_id
FROM tek_koleksiyon
WHERE c."id" = tek_koleksiyon."categoryId"
  AND c."collectionId" IS NULL
  AND c."deletedAt" IS NULL;

-- ---------- 4) Urun kart etiketleri ----------
--
--  Elle yonetilir. "Tukendi" BURADA YOK: o stok ve
--  availability alanindan hesaplanir. Elle bir bayrak olsaydi,
--  stok bitince isaretlemeyi unutan biri yuzunden satilamayan
--  urun satista gorunurdu.

ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isDiscount" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isPopular"  BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isNew"      BOOLEAN NOT NULL DEFAULT false;
