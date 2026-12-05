-- ============================================================
--  COK DILLI — urun varyanti adi ve koleksiyon slaytlari
--
--  Yalnizca EKLEME, hepsi NULL OLABILIR. Bos ceviri Turkceye
--  duser (pickLocalized).
-- ============================================================

ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "nameRu" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "nameEn" TEXT;
ALTER TABLE "ProductVariant" ADD COLUMN IF NOT EXISTS "nameAr" TEXT;

ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "titleRu" TEXT;
ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "titleEn" TEXT;
ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "titleAr" TEXT;
ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "taglineRu" TEXT;
ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "taglineEn" TEXT;
ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "taglineAr" TEXT;
ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "descriptionRu" TEXT;
ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "descriptionEn" TEXT;
ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "descriptionAr" TEXT;
ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "ctaLabelRu" TEXT;
ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "ctaLabelEn" TEXT;
ALTER TABLE "CollectionSlide" ADD COLUMN IF NOT EXISTS "ctaLabelAr" TEXT;
