-- ============================================================
--  TANITIM PENCERESI — COK DILLI ICERIK (Rusca/Ingilizce/Arapca)
--
--  Yalnizca EKLEME, hepsi NULL OLABILIR. mediaUrlRu/En/Ar
--  bos ise storefront Turkce "mediaUrl"e doner — her dil icin
--  ayri gorsel hazirlamak zorunlu degil, yalnizca mumkun
--  (bkz. schema.prisma Popup modelindeki yorum).
-- ============================================================

ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "titleRu" TEXT;
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "titleEn" TEXT;
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "titleAr" TEXT;
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "descriptionRu" TEXT;
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "descriptionEn" TEXT;
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "descriptionAr" TEXT;
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "mediaUrlRu" TEXT;
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "mediaUrlEn" TEXT;
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "mediaUrlAr" TEXT;
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "buttonLabelRu" TEXT;
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "buttonLabelEn" TEXT;
ALTER TABLE "Popup" ADD COLUMN IF NOT EXISTS "buttonLabelAr" TEXT;
