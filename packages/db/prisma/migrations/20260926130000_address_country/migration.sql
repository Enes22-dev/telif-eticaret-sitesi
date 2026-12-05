-- ============================================================
--  YURT DISI TESLIMAT — adres ve sipariste ulke
--
--  ISO 3166-1 alpha-2. Mevcut kayitlarin hepsi Turkiye
--  adresi oldugu icin varsayilan "TR".
-- ============================================================

ALTER TABLE "Address" ADD COLUMN IF NOT EXISTS "country" TEXT NOT NULL DEFAULT 'TR';
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "shipCountry" TEXT NOT NULL DEFAULT 'TR';
