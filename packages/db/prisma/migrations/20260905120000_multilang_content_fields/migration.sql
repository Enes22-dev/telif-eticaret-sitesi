-- ============================================================
--  COK DILLI ICERIK ALTYAPISI — Rusca / Ingilizce / Arapca
--
--  Yalnizca EKLEME: mevcut "name"/"description"/"shortDesc"
--  alanlari TURKCE kabul edilir ve DEGISMEDEN kalir. Yeni
--  alanlarin hepsi NULL OLABILIR — musteri bu ceviri
--  metinlerini zaman icinde doldurur; hicbiri zorunlu degil.
--
--  Bu asamada yalnizca YONETIM PANELI (Product/Category/
--  Collection) icin veri modeli hazirlanir. Musteri tarafinda
--  (storefront) hangi dilin gosterilecegi ve tanitim penceresi
--  (popup) cevirisi SONRAKI, ayrica onaylanacak bir asamadir.
-- ============================================================

-- ---------- Category ----------

ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "nameRu" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "nameEn" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "nameAr" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "descriptionRu" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "descriptionEn" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "descriptionAr" TEXT;

-- ---------- Collection ("Sayfalarımız") ----------
--
-- Yalnizca aciklama cevirisi istendi; sayfa adi ("name") icin
-- ceviri alani eklenmedi.

ALTER TABLE "Collection" ADD COLUMN IF NOT EXISTS "descriptionRu" TEXT;
ALTER TABLE "Collection" ADD COLUMN IF NOT EXISTS "descriptionEn" TEXT;
ALTER TABLE "Collection" ADD COLUMN IF NOT EXISTS "descriptionAr" TEXT;

-- ---------- Product ----------

ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "nameRu" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "nameEn" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "nameAr" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "descriptionRu" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "descriptionEn" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "descriptionAr" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "shortDescRu" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "shortDescEn" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "shortDescAr" TEXT;
