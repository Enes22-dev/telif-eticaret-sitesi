-- ============================================================
--  E-POSTA DILI — kullanici ve siparis
--
--  Yalnizca EKLEME. Mevcut kayitlar Turkce ("tr") kabul edilir;
--  onceki davranis zaten Turkce e-postaydi.
-- ============================================================

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "locale" TEXT NOT NULL DEFAULT 'tr';
ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "locale" TEXT NOT NULL DEFAULT 'tr';
