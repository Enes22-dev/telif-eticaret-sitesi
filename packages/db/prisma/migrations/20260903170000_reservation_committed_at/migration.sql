-- ============================================================
--  STOK REZERVASYONU — committedAt
--
--  Odeme onaylaninca rezervasyon "kalici satis" olarak
--  isaretlenir. Boylece:
--    - Sure-dolma temizligi (releaseExpiredReservations) bu
--      kaydi atlar; odenmis siparisin stogu geri verilmez.
--    - Odeme sirasinda rezervasyon suresi dolup stok envantere
--      donduyse, commitReservation stogu yeniden duser ve bu
--      alanla isaretler.
--
--  Mevcut veri KORUNUR: yalnizca yeni bir nullable kolon eklenir.
--  Gecmis rezervasyonlar committedAt = NULL kalir; bu dogru,
--  cunku onlar zaten sonuclanmis (released) veya artik onemsiz.
-- ============================================================

ALTER TABLE "StockReservation" ADD COLUMN IF NOT EXISTS "committedAt" TIMESTAMP(3);

-- Sure-dolma temizligi artik (releasedAt IS NULL AND committedAt IS NULL)
-- kayitlarini tarar; bu kismi indeks o sorguyu hizlandirir.
CREATE INDEX IF NOT EXISTS "StockReservation_pending_expiry_idx"
  ON "StockReservation" ("expiresAt")
  WHERE "releasedAt" IS NULL AND "committedAt" IS NULL;
