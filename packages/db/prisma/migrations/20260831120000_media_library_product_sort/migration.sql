-- ============================================================
--  MEDYA KUTUPHANESI + URUN SIRALAMASI
--
--  1) Media tablosu: merkezi gorsel deposu.
--  2) Product.sortOrder: kategori icindeki surukle-birak sirasi.
--
--  Mevcut veri KORUNUR: yalnizca ekleme yapilir, hicbir kolon
--  veya tablo dusurulmez.
-- ============================================================

-- ---------- 1) Urun siralamasi ----------
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "Product_categoryId_sortOrder_idx"
  ON "Product"("categoryId", "sortOrder");

-- Mevcut urunlere kategori icinde deterministik bir baslangic
-- sirasi ver (olusturma tarihine gore). Hepsi 0 kalirsa
-- surukle-birak ekrani rastgele siralanmis gorunurdu.
WITH ordered AS (
  SELECT "id",
         ROW_NUMBER() OVER (PARTITION BY "categoryId" ORDER BY "createdAt") - 1 AS rn
  FROM "Product"
)
UPDATE "Product" p
SET "sortOrder" = ordered.rn
FROM ordered
WHERE p."id" = ordered."id";

-- ---------- 2) Medya kutuphanesi ----------
CREATE TABLE IF NOT EXISTS "Media" (
    "id"            TEXT NOT NULL,
    "originalName"  TEXT NOT NULL,
    "storedName"    TEXT NOT NULL,
    "storagePath"   TEXT NOT NULL,
    "publicUrl"     TEXT NOT NULL,
    "mimeType"      TEXT NOT NULL,
    "format"        TEXT NOT NULL,
    "originalSize"  INTEGER NOT NULL,
    "optimizedSize" INTEGER NOT NULL,
    "width"         INTEGER,
    "height"        INTEGER,
    "sha256"        TEXT NOT NULL,
    "uploadedById"  TEXT,
    "createdAt"     TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"     TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Media_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Media_storagePath_key" ON "Media"("storagePath");
CREATE UNIQUE INDEX IF NOT EXISTS "Media_sha256_key"      ON "Media"("sha256");
CREATE INDEX        IF NOT EXISTS "Media_createdAt_idx"    ON "Media"("createdAt");
CREATE INDEX        IF NOT EXISTS "Media_originalName_idx" ON "Media"("originalName");
CREATE INDEX        IF NOT EXISTS "Media_uploadedById_idx" ON "Media"("uploadedById");

-- Yoneticinin hesabi silinirse medya kaydi KALIR (SET NULL).
-- Gorsel hala urunlerde kullaniliyor olabilir.
ALTER TABLE "Media"
  ADD CONSTRAINT "Media_uploadedById_fkey"
  FOREIGN KEY ("uploadedById") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- ============================================================
--  MADDE 1.10 — RLS ikinci koruma katmani
--
--  Supabase Data API tablolari disariya acar. Politika
--  tanimlanmadan RLS acmak = anon anahtarla ERISIM YOK.
--  Prisma etkilenmez (tablo sahibi rol RLS'i bypass eder).
-- ============================================================
ALTER TABLE "Media" ENABLE ROW LEVEL SECURITY;
