-- ============================================================
--  ULKEYE GORE KARGO UCRETI — panelden duzenlenir
--
--  Yalnizca YENI TABLO. Bos tablo = her ulkeye Turkiye ucreti
--  (onceki davranis). Veri eklemez.
-- ============================================================

CREATE TABLE IF NOT EXISTS "ShippingRate" (
    "country" TEXT NOT NULL,
    "fee" DECIMAL(10,2) NOT NULL,
    "freeShippingThreshold" DECIMAL(10,2),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShippingRate_pkey" PRIMARY KEY ("country")
);
