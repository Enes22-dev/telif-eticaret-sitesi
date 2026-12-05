-- ============================================================
--  YASAL METINLER — panelden dil bazinda duzenlenebilir
--
--  Yalnizca YENI TABLO. Satir yoksa storefront koddaki
--  varsayilan metni gosterir; bu migration veri eklemez.
-- ============================================================

CREATE TABLE IF NOT EXISTS "LegalDocument" (
    "slug" TEXT NOT NULL,
    "locale" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LegalDocument_pkey" PRIMARY KEY ("slug","locale")
);
